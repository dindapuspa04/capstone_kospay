"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { approvePayment, rejectPayment } from "./actions";
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CloseIcon,
  XCircleIcon,
} from "@/components/Icons";

const PRESET_REASONS = [
  "Foto bukti transfer buram / tidak terbaca",
  "Nominal transfer tidak sesuai tagihan + denda",
  "Tanggal atau rekening tujuan tidak sesuai",
];

export function PaymentVerificationActions({
  paymentId,
  invoiceNo,
  tenantName,
  canApprove,
}: {
  paymentId: string;
  invoiceNo: string;
  tenantName: string;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [approving, setApproving] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [feedbackTone, setFeedbackTone] = useState<"success" | "warning">("success");

  async function handleApprove() {
    setError("");
    setApproving(true);
    try {
      const res = await approvePayment(paymentId);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setFeedback(res.message);
      setFeedbackTone(res.notified && res.logged ? "success" : "warning");
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Gagal menyetujui pembayaran.");
    } finally {
      setApproving(false);
    }
  }

  async function handleRejectSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError("Alasan penolakan wajib diisi (minimal 3 karakter).");
      return;
    }

    setRejecting(true);
    try {
      const res = await rejectPayment(paymentId, trimmed);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setFeedback(res.message);
      setFeedbackTone(res.notified && res.logged ? "success" : "warning");
      setRejectOpen(false);
      setReason("");
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Gagal menolak bukti pembayaran.");
    } finally {
      setRejecting(false);
    }
  }

  return (
    <div className="space-y-2.5 pt-2">
      {error && !rejectOpen && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700 border border-red-100">
          <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {feedback && (
        <div className={`rounded-xl border p-3 text-xs font-medium ${
          feedbackTone === "success"
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-amber-200 bg-amber-50 text-amber-800"
        }`}>
          {feedback}
        </div>
      )}

      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={() => {
            setError("");
            setReason("");
            setRejectOpen(true);
          }}
          disabled={approving}
          className="btn-ghost flex-1 py-2.5 inline-flex items-center justify-center gap-1.5"
        >
          <XCircleIcon className="w-3.5 h-3.5 text-red-600" />
          Tolak Bukti
        </button>

        <button
          type="button"
          onClick={handleApprove}
          disabled={approving || !canApprove}
          title={
            !canApprove ? "Nominal transfer berbeda dari total tagihan" : undefined
          }
          className="btn flex-1 py-2.5 shadow-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <CheckCircleIcon className="w-3.5 h-3.5" />
          {approving ? "Memproses..." : "Setujui (Lunas)"}
        </button>
      </div>

      {rejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Tolak Bukti Pembayaran
                </h3>
                <p className="text-xs text-slate-400">
                  {tenantName} • <span className="font-mono">{invoiceNo}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                aria-label="Tutup"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700 border border-red-100">
                <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {feedback && (
              <div className="mb-4 flex items-start gap-2 rounded-xl bg-green-50 p-3 text-xs font-medium text-green-700 border border-green-100">
                <CheckCircleIcon className="w-4 h-4 shrink-0 text-green-500 mt-0.5" />
                <span>{feedback}</span>
              </div>
            )}

            <form onSubmit={handleRejectSubmit} className="space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Pilih Alasan Cepat (Opsional)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_REASONS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setReason(preset)}
                      className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 text-left transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Alasan Penolakan *
                </label>
                <textarea
                  name="note"
                  rows={3}
                  required
                  minLength={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Tuliskan alasan penolakan yang jelas agar penghuni bisa mengunggah ulang..."
                  className="input mt-1.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRejectOpen(false)}
                  className="btn-secondary"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={rejecting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {rejecting ? "Menolak..." : "Konfirmasi Tolak Bukti"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
