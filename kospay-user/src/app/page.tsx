import Link from "next/link";
import {
  AlertTriangle,
  ChevronRight,
  DoorClosed,
  Upload,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/AppStates";
import { OwnerBlockedView } from "@/components/OwnerBlockedView";
import {
  ComplaintStatusChip,
  InvoiceStatusChip,
  OverdueChip,
} from "@/components/StatusChip";
import { getTenantAuth } from "@/lib/auth";
import { formatDateTimeWIB, formatTanggalWIB, getTodayWIB } from "@/lib/date";
import { rupiah } from "@/lib/fine";
import {
  getActiveContract,
  getLatestTenantComplaint,
  getTenantInvoices,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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

  const [contract, invoices, latestComplaint] = await Promise.all([
    getActiveContract(auth.userId),
    getTenantInvoices(auth.userId),
    getLatestTenantComplaint(auth.userId),
  ]);

  const todayWib = getTodayWIB();
  const currentInvoice =
    invoices.find((inv) => inv.dbStatus !== "lunas") ?? invoices[0] ?? null;

  const roomCode = contract?.room?.code ?? currentInvoice?.roomCode ?? "-";
  const roomWing = contract?.room?.wing ?? currentInvoice?.roomWing ?? "-";
  const monthlyRent = contract?.monthlyRent ?? contract?.room?.price ?? 0;
  const facilitiesText =
    contract?.room?.facilities && contract.room.facilities.length > 0
      ? contract.room.facilities.slice(0, 3).join(", ")
      : "Belum ada data fasilitas";

  const renderPrimaryCta = () => {
    if (!currentInvoice) return null;

    if (currentInvoice.uiStatus === "belum_bayar") {
      return (
        <Link
          href={`/tagihan/${currentInvoice.id}/upload`}
          className="w-full min-h-[48px] rounded-xl px-4 text-base font-semibold flex items-center justify-center gap-2 transition-colors bg-teal-700 hover:bg-teal-800 text-white dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>Upload Bukti Bayar</span>
        </Link>
      );
    }

    if (currentInvoice.uiStatus === "ditolak") {
      return (
        <Link
          href={`/tagihan/${currentInvoice.id}/upload`}
          className="w-full min-h-[48px] rounded-xl px-4 text-base font-semibold flex items-center justify-center gap-2 transition-colors bg-rose-700 hover:bg-rose-800 text-white dark:bg-rose-600 dark:hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>Upload Ulang Bukti</span>
        </Link>
      );
    }

    return (
      <Link
        href={`/tagihan/${currentInvoice.id}`}
        className="w-full min-h-[48px] rounded-xl px-4 text-base font-semibold flex items-center justify-center gap-2 transition-colors bg-stone-100 hover:bg-stone-200 text-stone-900 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-500"
      >
        <ChevronRight className="w-4 h-4" aria-hidden="true" />
        <span>
          {currentInvoice.uiStatus === "menunggu_verifikasi"
            ? "Lihat Status Verifikasi"
            : "Lihat Rincian Lunas"}
        </span>
      </Link>
    );
  };

  return (
    <AppShell title="KosPay Penghuni">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Halo, {auth.profile.fullName}
          </p>
          <h2 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {contract?.room
              ? `Kamar ${roomCode} · Lorong ${roomWing}`
              : "Belum ada kamar aktif"}
          </h2>
        </div>
        <span className="text-xs font-medium text-stone-500 dark:text-stone-400 whitespace-nowrap tabular-nums">
          {formatTanggalWIB(todayWib)} WIB
        </span>
      </div>

      {currentInvoice ? (
        <>
          {currentInvoice.isOverdue && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 dark:border-rose-900/80 bg-rose-50 dark:bg-rose-950/40 p-4 flex items-start gap-3"
            >
              <AlertTriangle
                className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-base font-semibold text-rose-900 dark:text-rose-200 leading-snug">
                  Lewat jatuh tempo {currentInvoice.daysPastDue} hari
                </p>
                <p className="text-sm text-rose-800 dark:text-rose-300 leading-relaxed">
                  {currentInvoice.inGracePeriod
                    ? "Masih dalam masa tenggang 7 hari. Segera transfer agar tidak kena denda Rp10.000/hari."
                    : `Estimasi denda sampai hari ini ${rupiah(
                        currentInvoice.effectiveFine
                      )} (Rp10.000/hari setelah masa tenggang 7 hari).`}
                </p>
              </div>
            </div>
          )}

          <section
            aria-labelledby="tagihan-bulan-ini-heading"
            className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 shadow-sm space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p
                  id="tagihan-bulan-ini-heading"
                  className="text-sm font-medium text-stone-600 dark:text-stone-400"
                >
                  Tagihan Bulan Ini
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-stone-900 dark:text-stone-100">
                  {currentInvoice.periodLabel}
                </h3>
              </div>
              <InvoiceStatusChip status={currentInvoice.uiStatus} />
            </div>

            <div className="space-y-1.5">
              <p className="text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-100 tabular-nums">
                {rupiah(currentInvoice.totalAmount)}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600 dark:text-stone-400">
                <span>
                  Jatuh tempo {formatTanggalWIB(currentInvoice.dueDate)}
                </span>
                {currentInvoice.effectiveFine > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-700 dark:text-rose-400 font-medium tabular-nums">
                      Termasuk denda {rupiah(currentInvoice.effectiveFine)}
                    </span>
                  </>
                )}
              </div>
            </div>

            {currentInvoice.isOverdue && (
              <div>
                <OverdueChip daysLate={currentInvoice.daysPastDue} />
              </div>
            )}

            <div className="pt-1 space-y-2">
              {renderPrimaryCta()}

              {(currentInvoice.uiStatus === "belum_bayar" ||
                currentInvoice.uiStatus === "ditolak") && (
                <Link
                  href={`/tagihan/${currentInvoice.id}`}
                  className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-teal-800 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center justify-center transition-colors"
                >
                  Lihat rincian tagihan &amp; denda
                </Link>
              )}
            </div>
          </section>
        </>
      ) : (
        <EmptyState
          title="Belum ada tagihan"
          description="Tagihan bulan ini belum terbit. Kamu bisa cek detail kamar dan kontrakmu kapan saja."
          actionLabel="Lihat Info Kamar"
          actionHref="/akun"
        />
      )}

      <Link
        href="/akun"
        className="w-full text-left rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-4 flex items-center justify-between gap-3 hover:border-stone-300 dark:hover:border-stone-700 transition-colors min-h-[72px] focus-visible:outline-2 focus-visible:outline-teal-600"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
            <DoorClosed className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
              {contract?.room
                ? `Kamar ${roomCode} · Lorong ${roomWing}`
                : "Info Kamar & Kontrak"}
            </p>
            <p className="text-sm text-stone-600 dark:text-stone-400 truncate">
              {contract
                ? `${rupiah(monthlyRent)}/bln · ${facilitiesText}`
                : "Belum ada kontrak sewa aktif"}
            </p>
          </div>
        </div>
        <ChevronRight
          className="w-5 h-5 text-stone-400 shrink-0"
          aria-hidden="true"
        />
      </Link>

      <section aria-label="Keluhan terakhir">
        {latestComplaint ? (
          <Link
            href={`/keluhan/${latestComplaint.id}`}
            className="block w-full text-left rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-4 space-y-2.5 hover:border-stone-300 dark:hover:border-stone-700 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-stone-600 dark:text-stone-400 inline-flex items-center gap-1.5">
                <Wrench className="w-4 h-4" aria-hidden="true" />
                <span>Keluhan Terakhir</span>
              </span>
              <ComplaintStatusChip status={latestComplaint.status} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-base font-semibold text-stone-900 dark:text-stone-100 truncate">
                  {latestComplaint.title}
                </p>
                <p className="text-sm text-stone-600 dark:text-stone-400 mt-0.5">
                  {latestComplaint.category
                    ? `Kategori ${latestComplaint.category} · `
                    : ""}
                  {formatDateTimeWIB(latestComplaint.createdAt)}
                </p>
              </div>
              <ChevronRight
                className="w-5 h-5 text-stone-400 shrink-0"
                aria-hidden="true"
              />
            </div>
          </Link>
        ) : (
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
                Keluhan Terakhir
              </p>
              <p className="mt-1 text-base text-stone-700 dark:text-stone-300">
                Belum ada keluhan yang dikirim.
              </p>
            </div>
            <Link
              href="/keluhan/baru"
              className="min-h-[44px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-semibold text-teal-700 dark:text-teal-400 flex items-center whitespace-nowrap hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
            >
              Lapor
            </Link>
          </div>
        )}
      </section>
    </AppShell>
  );
}
