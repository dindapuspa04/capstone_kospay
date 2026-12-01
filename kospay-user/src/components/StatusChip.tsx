import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Hourglass,
  Wrench,
  XCircle,
} from "lucide-react";
import type { DbTicketStatus, UiInvoiceStatus } from "@/types/portal";

interface InvoiceStatusChipProps {
  status: UiInvoiceStatus;
  compact?: boolean;
}

export function InvoiceStatusChip({
  status,
  compact = false,
}: InvoiceStatusChipProps) {
  const base = compact
    ? "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0"
    : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-semibold border whitespace-nowrap shrink-0";

  switch (status) {
    case "belum_bayar":
      return (
        <span
          className={`${base} bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Belum Bayar</span>
        </span>
      );
    case "menunggu_verifikasi":
      return (
        <span
          className={`${base} bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80`}
        >
          <Hourglass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Menunggu Verifikasi</span>
        </span>
      );
    case "lunas":
      return (
        <span
          className={`${base} bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Lunas</span>
        </span>
      );
    case "ditolak":
      return (
        <span
          className={`${base} bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80`}
        >
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Ditolak</span>
        </span>
      );
  }
}

export function OverdueChip({ daysLate }: { daysLate?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80 whitespace-nowrap shrink-0">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {daysLate && daysLate > 0
          ? `Lewat Jatuh Tempo (${daysLate} hr)`
          : "Lewat Jatuh Tempo"}
      </span>
    </span>
  );
}

export function ComplaintStatusChip({ status }: { status: DbTicketStatus }) {
  const base =
    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0";

  switch (status) {
    case "dilaporkan":
      return (
        <span
          className={`${base} bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Dilaporkan</span>
        </span>
      );
    case "diproses":
      return (
        <span
          className={`${base} bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80`}
        >
          <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Diproses</span>
        </span>
      );
    case "selesai":
      return (
        <span
          className={`${base} bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Selesai</span>
        </span>
      );
  }
}
