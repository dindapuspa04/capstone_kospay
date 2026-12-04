import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  Send,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/AppStates";
import { OwnerBlockedView } from "@/components/OwnerBlockedView";
import { getTenantAuth } from "@/lib/auth";
import { formatDateTimeWIB } from "@/lib/date";
import { getTenantNotifications } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function NotifikasiPage() {
  const auth = await getTenantAuth();

  if (auth.status === "forbidden_owner") {
    return <OwnerBlockedView email={auth.email} />;
  }

  if (auth.status === "missing_profile") {
    return (
      <OwnerBlockedView
        title="Profil Penghuni Belum Terhubung"
        message="Akun Anda belum terhubung dengan data penghuni di KosPay. Hubungi pemilik kos untuk mengaktifkan akun."
        email={auth.email}
      />
    );
  }

  const notifications = await getTenantNotifications(auth.userId);

  return (
    <AppShell title="Notifikasi" backHref="/" showBell={false}>
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
          Riwayat Notifikasi
        </h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Pengingat tagihan bulanan dan status verifikasi pembayaran sewa.
        </p>
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          title="Belum ada notifikasi"
          description="Pengingat jatuh tempo tagihan dan hasil verifikasi pembayaran dari pemilik kos akan tampil di sini."
          actionLabel="Lihat Tagihan"
          actionHref="/tagihan"
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => {
            const toneBadge =
              item.tone === "green"
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                : item.tone === "red"
                ? "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                : item.tone === "amber"
                ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300";

            const ToneIcon =
              item.tone === "green"
                ? CheckCircle2
                : item.tone === "red"
                ? XCircle
                : item.tone === "amber"
                ? Clock
                : Bell;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-4 space-y-2.5"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${toneBadge}`}
                  >
                    <ToneIcon className="w-4 h-4" aria-hidden="true" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {item.title}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300 uppercase shrink-0">
                        {item.channel === "telegram" && (
                          <Send className="w-2.5 h-2.5" aria-hidden="true" />
                        )}
                        {item.channel}
                      </span>
                    </div>

                    <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                      {item.message}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        {formatDateTimeWIB(item.timestamp)}
                      </span>

                      {item.invoiceId && (
                        <Link
                          href={`/tagihan/${item.invoiceId}`}
                          className="inline-flex items-center gap-0.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                        >
                          <span>Lihat Tagihan</span>
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
