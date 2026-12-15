"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  ImagePlus,
  Info,
  Loader2,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { InvoiceStatusChip } from "@/components/StatusChip";
import { formatTanggalWIB } from "@/lib/date";
import { calculateFineBreakdown, rupiah } from "@/lib/fine";
import {
  ALLOWED_PROOF_MIME_TYPES,
  MAX_PROOF_BYTES,
  validateTransferDateWib,
} from "@/lib/payment-upload";
import type { UiInvoiceStatus } from "@/types/portal";
import { submitPaymentProofAction } from "./actions";

interface UploadProofFormProps {
  invoiceId: string;
  invoiceNo: string;
  periodLabel: string;
  roomCode: string | null;
  uiStatus: UiInvoiceStatus;
  rejectionReason: string | null;
  issuedDate: string;
  dueDate: string;
  rent: number;
  itemsSnapshot: Array<{ kind: "rent" | "addon"; name: string; amount: number }>;
  todayWib: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadProofForm({
  invoiceId,
  invoiceNo,
  periodLabel,
  roomCode,
  uiStatus,
  rejectionReason,
  issuedDate,
  dueDate,
  rent,
  itemsSnapshot,
  todayWib,
}: UploadProofFormProps) {
  const initialTransferDate = todayWib >= issuedDate ? todayWib : issuedDate;

  const [transferDate, setTransferDate] = useState<string>(initialTransferDate);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const dateValidationError = validateTransferDateWib(
    transferDate,
    issuedDate,
    todayWib
  );

  const fineBreakdown = !dateValidationError
    ? calculateFineBreakdown(dueDate, transferDate)
    : calculateFineBreakdown(dueDate, initialTransferDate);

  const principal = itemsSnapshot.length > 0
    ? itemsSnapshot.reduce((sum, item) => sum + Number(item.amount), 0)
    : rent;
  const totalPayable = principal + fineBreakdown.fineAmount;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0] ?? null;

    if (!file) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }

    if (
      !ALLOWED_PROOF_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_PROOF_MIME_TYPES)[number]
      )
    ) {
      e.target.value = "";
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      setError("Format berkas harus JPG atau PNG.");
      return;
    }

    if (file.size > MAX_PROOF_BYTES) {
      e.target.value = "";
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      setError("Ukuran berkas bukti transfer maksimal 5 MB.");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    const nextPreview = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(nextPreview);
  }

  function handleClearFile() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const dateErr = validateTransferDateWib(transferDate, issuedDate, todayWib);
    if (dateErr) {
      setError(dateErr);
      return;
    }

    if (!selectedFile) {
      setError("Pilih foto bukti transfer (JPG atau PNG) terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("transferDate", transferDate);
      fd.set("proof", selectedFile);

      const res = await submitPaymentProofAction(invoiceId, fd);
      if (res?.error) {
        setError(res.error);
        setIsSubmitting(false);
      }
    } catch (err: any) {
      if (err?.digest?.startsWith?.("NEXT_REDIRECT")) {
        return;
      }
      setError(err?.message || "Gagal mengunggah bukti transfer. Coba lagi.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {uiStatus === "ditolak" && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/45 p-4 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-bold text-base">
            <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Upload Ulang Bukti Transfer</span>
          </div>
          <p className="text-sm text-rose-900 dark:text-rose-200 font-medium">
            Alasan penolakan sebelumnya: &ldquo;
            {rejectionReason || "Bukti pembayaran tidak valid"}&rdquo;
          </p>
        </div>
      )}

      {/* Ringkasan Tagihan */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              {periodLabel}
            </h2>
            <p className="text-xs font-mono text-stone-600 dark:text-stone-400">
              {invoiceNo}
              {roomCode ? ` · Kamar ${roomCode}` : ""}
            </p>
          </div>
          <InvoiceStatusChip status={uiStatus} compact />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
          <span>Terbit {formatTanggalWIB(issuedDate)}</span>
          <span aria-hidden="true">·</span>
          <span>Jatuh tempo {formatTanggalWIB(dueDate)}</span>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-3 text-sm font-medium text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Input Tanggal Transfer */}
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="transfer-date"
              className="flex items-center gap-1.5 text-sm font-semibold text-stone-800 dark:text-stone-200"
            >
              <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Tanggal Transfer (WIB) *</span>
            </label>
            <input
              id="transfer-date"
              name="transferDate"
              type="date"
              required
              min={issuedDate}
              max={todayWib}
              value={transferDate}
              onChange={(e) => {
                setError(null);
                setTransferDate(e.target.value);
              }}
              className="w-full min-h-[48px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] px-3.5 text-base text-stone-900 dark:text-stone-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Rentang valid: {formatTanggalWIB(issuedDate)} s/d{" "}
              {formatTanggalWIB(todayWib)} WIB.
            </p>
            {dateValidationError && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                {dateValidationError}
              </p>
            )}
          </div>

          {/* Rincian Nominal Real-time */}
          <div className="border-t border-stone-200/80 dark:border-stone-800 pt-3.5 space-y-2 text-sm">
            {itemsSnapshot.map((item, index) => (
              <div
                key={`${item.kind}-${item.name}-${index}`}
                className="flex items-center justify-between gap-4"
              >
                <span className="text-stone-700 dark:text-stone-300">
                  {item.name}
                </span>
                <span className="font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                  {rupiah(item.amount)}
                </span>
              </div>
            ))}

            <div className="flex items-start justify-between gap-4">
              <span className="text-stone-700 dark:text-stone-300 leading-snug">
                {fineBreakdown.fineAmount > 0
                  ? `Denda (${fineBreakdown.chargeableDays} hari × Rp10.000)`
                  : fineBreakdown.inGracePeriod
                  ? `Denda (masa tenggang hari ke-${fineBreakdown.daysPastDue}/7)`
                  : "Denda keterlambatan"}
              </span>
              <span
                className={`font-semibold tabular-nums shrink-0 ${
                  fineBreakdown.fineAmount > 0
                    ? "text-rose-700 dark:text-rose-400"
                    : "text-stone-900 dark:text-stone-100"
                }`}
              >
                {rupiah(fineBreakdown.fineAmount)}
              </span>
            </div>

            <div className="border-t border-dashed border-stone-200 dark:border-stone-700 pt-2.5 flex items-center justify-between gap-4">
              <span className="text-base font-bold text-stone-900 dark:text-stone-100">
                Total yang Harus Dibayar
              </span>
              <span className="text-xl font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                {rupiah(totalPayable)}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-stone-100 dark:bg-stone-800/70 p-3 flex items-start gap-2 text-xs text-stone-700 dark:text-stone-300">
            <Info
              className="w-4 h-4 shrink-0 mt-0.5 text-stone-500 dark:text-stone-400"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Denda dihitung otomatis sesuai tanggal transfer: bebas denda hingga
              7 hari setelah jatuh tempo, lalu Rp10.000/hari (maksimal
              Rp150.000).
            </p>
          </div>
        </section>

        {/* Input File Bukti Transfer + Pratinjau */}
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-3">
          <label
            htmlFor="proof-file"
            className="block text-sm font-semibold text-stone-800 dark:text-stone-200"
          >
            Foto / Screenshot Bukti Transfer *
          </label>

          {!previewUrl ? (
            <label
              htmlFor="proof-file"
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 dark:border-stone-700 bg-stone-50/70 dark:bg-[#111513] px-4 py-8 text-center cursor-pointer hover:border-teal-600 dark:hover:border-teal-500 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                <ImagePlus className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                  Pilih gambar bukti transfer
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Format JPG atau PNG · Maksimal 5 MB
                </p>
              </div>
              <input
                id="proof-file"
                name="proof"
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          ) : (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Pratinjau bukti transfer"
                  className="w-full max-h-72 object-contain mx-auto"
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-[#111513] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                    {selectedFile?.name}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    {selectedFile ? formatFileSize(selectedFile.size) : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearFile}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ganti</span>
                </button>
              </div>
            </div>
          )}
        </section>

        <button
          type="submit"
          disabled={isSubmitting || Boolean(dateValidationError) || !selectedFile}
          className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-white text-base font-semibold flex items-center justify-center gap-2 transition-all dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              <span>Mengunggah bukti...</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Kirim Bukti Pembayaran</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
