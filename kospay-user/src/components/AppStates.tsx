import Link from "next/link";
import { AlertCircle, FileText } from "lucide-react";

export function ScreenSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 animate-pulse" aria-label="Memuat data">
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-4 w-32 rounded bg-stone-200 dark:bg-stone-800" />
          <div className="h-6 w-24 rounded-lg bg-stone-200 dark:bg-stone-800" />
        </div>
        <div className="h-8 w-44 rounded bg-stone-200 dark:bg-stone-800" />
        <div className="h-4 w-56 rounded bg-stone-200 dark:bg-stone-800" />
        <div className="h-12 w-full rounded-xl bg-stone-200 dark:bg-stone-800" />
      </div>

      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-28 rounded bg-stone-200 dark:bg-stone-800" />
            <div className="h-6 w-20 rounded-lg bg-stone-200 dark:bg-stone-800" />
          </div>
          <div className="h-5 w-36 rounded bg-stone-200 dark:bg-stone-800" />
          <div className="h-4 w-48 rounded bg-stone-200 dark:bg-stone-800" />
        </div>
      ))}
    </div>
  );
}

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
}

export function EmptyState({
  title = "Belum ada tagihan",
  description = "Tagihan sewa bulanan akan muncul di sini setelah diterbitkan pemilik kos.",
  actionLabel,
  actionHref,
}: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] px-6 py-10 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
        <FileText className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
        {title}
      </h3>
      <p className="mt-1.5 text-base text-stone-600 dark:text-stone-400 leading-relaxed">
        {description}
      </p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-teal-700 px-5 py-2.5 text-base font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}

export function ErrorState({
  title = "Gagal memuat data",
  description = "Koneksi terganggu. Cek jaringan internetmu lalu coba muat ulang halaman ini.",
  actionHref,
  actionLabel,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 dark:border-rose-900/80 bg-rose-50/70 dark:bg-rose-950/30 px-6 py-8 text-center"
    >
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300">
        <AlertCircle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
        {title}
      </h3>
      <p className="mt-1.5 text-base text-stone-700 dark:text-stone-300 leading-relaxed">
        {description}
      </p>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-rose-700 px-5 py-2.5 text-base font-semibold text-white hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500 transition-colors"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
