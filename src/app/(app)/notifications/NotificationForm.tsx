"use client";

import { useState } from "react";
import { sendManualReminder } from "./actions";
import { SendIcon, CheckCircleIcon, AlertTriangleIcon } from "@/components/Icons";

interface UnpaidInvoice {
  id: string;
  invoice_no: string;
  period: string;
  due_date: string;
  rent: number;
  fine: number;
  contracts: {
    rooms: { code: string };
    profiles: {
      id: string;
      full_name: string;
      telegram_chat_id: number | null;
      phone: string | null;
    };
  };
}

export function NotificationForm({
  unpaidInvoices,
}: {
  unpaidInvoices: UnpaidInvoice[];
}) {
  const [selectedId, setSelectedId] = useState(unpaidInvoices[0]?.id || "");
  const selected = unpaidInvoices.find((i) => i.id === selectedId);

  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const total = selected
    ? Number(selected.rent) + Number(selected.fine)
    : 0;

  const defaultMsg = selected
    ? `Halo ${selected.contracts?.profiles?.full_name}, tagihan sewa Kamar ${selected.contracts?.rooms?.code} periode ${selected.period} sebesar Rp ${total.toLocaleString(
      "id-ID"
    )} jatuh tempo pada ${selected.due_date}. Mohon segera lakukan pembayaran. Terima kasih!`
    : "";

  const [message, setMessage] = useState(defaultMsg);

  async function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setStatusMsg("");

    const fd = new FormData(e.currentTarget);
    try {
      const res = await sendManualReminder(fd);
      setStatusMsg(res.message);
    } catch (err: any) {
      setStatusMsg("Error: " + (err.message || "Gagal mengirim notifikasi"));
    } finally {
      setLoading(false);
    }
  }

  if (unpaidInvoices.length === 0) {
    return (
      <div className="card text-center py-10 text-slate-500">
        <span className="text-4xl block mb-2"></span>
        <p className="font-bold text-slate-800">Semua Tagihan Sudah Lunas!</p>
        <p className="text-xs text-slate-400 mt-0.5">Tidak ada tagihan tertunggak yang perlu dikirimkan pengingat.</p>
      </div>
    );
  }

  return (
    <div className="card space-y-4">
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">
          Kirim Pengingat Tagihan Manual
        </h2>
        <p className="text-xs text-slate-400">
          Kirim pesan pemberitahuan tagihan ke Telegram penyewa atau catat ke log sistem
        </p>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl p-3 text-xs font-semibold ${statusMsg.startsWith("Error")
              ? "bg-red-50 text-red-700 border border-red-200"
              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
            }`}
        >
          {statusMsg}
        </div>
      )}

      <form onSubmit={handleSend} className="space-y-4">
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Pilih Tagihan / Penyewa Yang Belum Bayar *
          </label>
          <select
            name="invoice_id"
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              const found = unpaidInvoices.find((i) => i.id === e.target.value);
              if (found) {
                const tot = Number(found.rent) + Number(found.fine);
                setMessage(
                  `Halo ${found.contracts?.profiles?.full_name}, tagihan sewa Kamar ${found.contracts?.rooms?.code} periode ${found.period} sebesar Rp ${tot.toLocaleString(
                    "id-ID"
                  )} jatuh tempo pada ${found.due_date}. Mohon segera lakukan pembayaran.`
                );
              }
            }}
            className="input mt-1.5 font-bold text-slate-800"
          >
            {unpaidInvoices.map((inv) => (
              <option key={inv.id} value={inv.id}>
                {inv.invoice_no} — Kamar {inv.contracts?.rooms?.code} (
                {inv.contracts?.profiles?.full_name}) • Rp{" "}
                {(Number(inv.rent) + Number(inv.fine)).toLocaleString("id-ID")}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Isi Pesan Pengingat
          </label>
          <textarea
            name="message"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="input mt-1.5 text-xs leading-relaxed"
          ></textarea>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500">
            {selected?.contracts?.profiles?.telegram_chat_id ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-600 font-semibold">
                <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-500" />
                Akun Telegram penghuni tertaut (Pesan dikirim langsung ke bot)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-500" />
                Chat ID Telegram belum tertaut (Pesan akan otomatis dicatat di riwayat log)
              </span>
            )}
          </span>
          <button type="submit" disabled={loading} className="btn shadow-md inline-flex items-center gap-2">
            <SendIcon className="w-4 h-4" />
            {loading ? "Mengirim..." : "Kirim Pengingat Sekarang"}
          </button>
        </div>
      </form>
    </div>
  );
}
