"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/AppStates";
import { InvoiceStatusChip, OverdueChip } from "@/components/StatusChip";
import { formatTanggalWIB } from "@/lib/date";
import { rupiah } from "@/lib/fine";
import type { InvoiceView } from "@/types/portal";

type InvoiceFilter = "semua" | "belum_lunas" | "lunas";

export function InvoicesListClient({ invoices }: { invoices: InvoiceView[] }) {
  const [filter, setFilter] = useState<InvoiceFilter>("semua");

  if (invoices.length === 0) {
    return (
      <EmptyState
        title="Belum ada tagihan"
        description="Tagihan sewa bulanan kamarmu akan tampil berurutan dari yang terbaru di sini."
      />
    );
  }

  const sorted = [...invoices].sort((a, b) =>
    b.dueDate.localeCompare(a.dueDate)
  );

  const filtered = sorted.filter((inv) => {
    if (filter === "belum_lunas") return inv.uiStatus !== "lunas";
    if (filter === "lunas") return inv.uiStatus === "lunas";
    return true;
  });

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Filter status tagihan"
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-200/75 dark:bg-stone-800/80"
      >
        {(
          [
            { key: "semua", label: "Semua" },
            { key: "belum_lunas", label: "Belum Lunas" },
            { key: "lunas", label: "Lunas" },
          ] as { key: InvoiceFilter; label: string }[]
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.key)}
              className={`min-h-[44px] px-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                active
                  ? "bg-white dark:bg-[#171C1A] text-stone-900 dark:text-stone-100 shadow-sm"
                  : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada tagihan"
          description={
            filter === "lunas"
              ? "Belum ada tagihan yang berstatus Lunas."
              : "Semua tagihanmu sudah lunas."
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((inv) => (
            <Link
              key={inv.id}
              href={`/tagihan/${inv.id}`}
              className="block w-full text-left rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-4 space-y-3 hover:border-stone-300 dark:hover:border-stone-700 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    {inv.periodLabel}
                  </h2>
                  <p className="text-sm text-stone-600 dark:text-stone-400">
                    Jatuh tempo {formatTanggalWIB(inv.dueDate)}
                  </p>
                </div>
                <ChevronRight
                  className="w-5 h-5 text-stone-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                  {rupiah(inv.totalAmount)}
                </span>
                {inv.effectiveFine > 0 && inv.uiStatus !== "lunas" && (
                  <span className="text-xs font-medium text-rose-700 dark:text-rose-400 tabular-nums">
                    Sewa {rupiah(inv.rent)} + Denda {rupiah(inv.effectiveFine)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <InvoiceStatusChip status={inv.uiStatus} compact />
                {inv.isOverdue && <OverdueChip daysLate={inv.daysPastDue} />}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
