import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileImage,
  Hourglass,
  Info,
  Upload,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ErrorState } from "@/components/AppStates";
import { OwnerBlockedView } from "@/components/OwnerBlockedView";
import { InvoiceStatusChip, OverdueChip } from "@/components/StatusChip";
import { getTenantAuth } from "@/lib/auth";
import { formatTanggalWIB } from "@/lib/date";
import { rupiah } from "@/lib/fine";
import { getTenantInvoiceDetail } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function TagihanDetailPage({
  params,
}: {
  params: { id: string };
}) {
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

  const invoice = await getTenantInvoiceDetail(auth.userId, params.id);

  if (!invoice) {
    return (
      <AppShell title="Detail Tagihan" backHref="/tagihan">
        <ErrorState
          title="Tagihan tidak ditemukan"
          description="Tagihan ini tidak ada atau tidak termasuk dalam akun penghuni Anda."
          actionHref="/tagihan"
          actionLabel="Kembali ke Daftar Tagihan"
        />
      </AppShell>
    );
  }

  const fineLabel =
    invoice.uiStatus === "lunas"
      ? "Denda final"
      : invoice.uiStatus === "menunggu_verifikasi"
      ? "Nominal terkunci sesuai tanggal transfer"
      : "Estimasi denda sampai hari ini";

  const canUpload =
    invoice.uiStatus === "belum_bayar" || invoice.uiStatus === "ditolak";

  const stickyCta = canUpload ? (
    <Link
      href={`/tagihan/${invoice.id}/upload`}
      className={`w-full min-h-[48px] rounded-xl text-white text-base font-semibold flex items-center justify-center gap-2 transition-colors ${
        invoice.uiStatus === "ditolak"
          ? "bg-rose-700 hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500"
          : "bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
      }`}
    >
      <Upload className="w-4 h-4" aria-hidden="true" />
      <span>
        {invoice.uiStatus === "ditolak" ? "Upload Ulang" : "Upload Bukti Bayar"}
      </span>
    </Link>
  ) : undefined;

  return (
    <AppShell
      title="Detail Tagihan"
      backHref="/tagihan"
      showBell={false}
      stickyCta={stickyCta}
    >
      {invoice.uiStatus === "ditolak" && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/45 p-4 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-bold text-base">
            <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Bukti Pembayaran Ditolak</span>
          </div>
          <p className="text-base text-rose-900 dark:text-rose-200 font-semibold">
            Alasan: &ldquo;
            {invoice.rejectionReason || "Bukti transfer tidak terbaca"}
            &rdquo;
          </p>
          <p className="text-sm text-rose-800 dark:text-rose-300">
            Silakan tekan tombol Upload Ulang di bawah dengan foto struk yang
            jelas.
          </p>
        </div>
      )}

      {invoice.uiStatus === "menunggu_verifikasi" && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3">
          <Hourglass
            className="w-5 h-5 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
            Bukti transfermu sedang dicek pemilik kos. Nominal sudah terkunci
            sesuai tanggal transfer yang kamu kirim.
          </p>
        </div>
      )}

      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {invoice.periodLabel}
            </h2>
            <p className="text-sm font-mono text-stone-600 dark:text-stone-400">
              {invoice.invoiceNo}
              {invoice.roomCode ? ` · Kamar ${invoice.roomCode}` : ""}
            </p>
          </div>
          <InvoiceStatusChip status={invoice.uiStatus} compact />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600 dark:text-stone-400">
          <span>Terbit {formatTanggalWIB(invoice.issuedDate)}</span>
          <span aria-hidden="true">·</span>
          <span>Jatuh tempo {formatTanggalWIB(invoice.dueDate)}</span>
        </div>

        {invoice.isOverdue && (
          <div>
            <OverdueChip daysLate={invoice.daysPastDue} />
          </div>
        )}

        <div className="border-t border-stone-200/80 dark:border-stone-800 pt-3.5 space-y-2.5 text-base">
          <div className="flex items-center justify-between gap-4">
            <span className="text-stone-700 dark:text-stone-300">
              Sewa kamar (all-in)
            </span>
            <span className="font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
              {rupiah(invoice.rent)}
            </span>
          </div>

          <div className="flex items-start justify-between gap-4">
            <span className="text-stone-700 dark:text-stone-300 leading-snug">
              {fineLabel}
            </span>
            <span
              className={`font-semibold tabular-nums shrink-0 ${
                invoice.effectiveFine > 0
                  ? "text-rose-700 dark:text-rose-400"
                  : "text-stone-900 dark:text-stone-100"
              }`}
            >
              {rupiah(invoice.effectiveFine)}
            </span>
          </div>

          <div className="border-t border-dashed border-stone-200 dark:border-stone-700 pt-2.5 flex items-center justify-between gap-4">
            <span className="font-bold text-stone-900 dark:text-stone-100">
              Total
            </span>
            <span className="text-xl font-bold text-stone-900 dark:text-stone-100 tabular-nums">
              {rupiah(invoice.totalAmount)}
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-stone-100 dark:bg-stone-800/70 p-3 flex items-start gap-2.5 text-sm text-stone-700 dark:text-stone-300">
          <Info
            className="w-4 h-4 shrink-0 mt-0.5 text-stone-500 dark:text-stone-400"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Aturan denda: masa tenggang 7 hari setelah jatuh tempo, lalu
            Rp10.000/hari (maksimal Rp150.000).
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-3.5">
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
          Timeline Status
        </h3>
        <ol className="space-y-4">
          {invoice.timeline.map((step, index) => {
            const isLast = index === invoice.timeline.length - 1;
            const iconColor =
              step.tone === "green"
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : step.tone === "red"
                ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                : step.tone === "amber"
                ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300";

            const StepIcon =
              step.tone === "green"
                ? CheckCircle2
                : step.tone === "red"
                ? AlertCircle
                : step.tone === "amber"
                ? Hourglass
                : Clock;

            return (
              <li key={step.id} className="relative flex gap-3">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[15px] top-8 bottom-[-16px] w-px bg-stone-200 dark:bg-stone-700"
                  />
                )}
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${iconColor}`}
                >
                  <StepIcon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 pb-1">
                  <p className="text-base font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                    {step.title}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    {step.timestamp}
                  </p>
                  {step.description && (
                    <p className="text-sm text-stone-700 dark:text-stone-300 mt-1 leading-relaxed">
                      {step.description}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-3.5">
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
          Riwayat Percobaan Pembayaran
        </h3>

        {invoice.attempts.length === 0 ? (
          <p className="text-base text-stone-600 dark:text-stone-400">
            Belum ada bukti pembayaran yang diunggah untuk periode ini.
          </p>
        ) : (
          <div className="space-y-3">
            {invoice.attempts.map((att) => (
              <div
                key={att.id}
                className="rounded-xl border border-stone-200 dark:border-stone-800 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                      {rupiah(att.amount)}
                    </p>
                    <p className="text-sm text-stone-600 dark:text-stone-400">
                      Tanggal transfer: {formatTanggalWIB(att.transferDateWib)}
                    </p>
                  </div>
                  <InvoiceStatusChip
                    status={
                      att.status === "disetujui"
                        ? "lunas"
                        : att.status === "ditolak"
                        ? "ditolak"
                        : "menunggu_verifikasi"
                    }
                    compact
                  />
                </div>

                {att.note && att.status === "ditolak" && (
                  <p className="text-sm font-medium text-rose-700 dark:text-rose-400">
                    Alasan penolakan: {att.note}
                  </p>
                )}

                <div className="flex items-center gap-3 pt-1">
                  {att.signedProofUrl ? (
                    <a
                      href={att.signedProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={att.signedProofUrl}
                        alt="Bukti transfer"
                        className="w-12 h-14 object-cover rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-800"
                      />
                    </a>
                  ) : (
                    <div className="w-12 h-14 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-800 flex items-center justify-center shrink-0 text-stone-400">
                      <FileImage className="w-5 h-5" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0 text-xs text-stone-500 dark:text-stone-400">
                    <p className="font-medium text-stone-700 dark:text-stone-300 truncate">
                      {att.proofPath
                        ? att.proofPath.split("/").pop()
                        : "Tanpa lampiran"}
                    </p>
                    <p>Diunggah {att.submittedAtWib}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
