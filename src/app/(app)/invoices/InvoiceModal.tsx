"use client";

import { useState } from "react";
import { generateMonthlyInvoices, createManualInvoice, markAsPaid } from "./actions";
import {
  ZapIcon,
  PlusIcon,
  CheckCircleIcon,
  CloseIcon,
  AlertTriangleIcon,
} from "@/components/Icons";

interface ActiveContract {
  id: string;
  contract_no: string;
  monthly_rent: number;
  due_day: number;
  rooms: { code: string };
  profiles: { full_name: string };
}

export function GenerateInvoicesButton({ period }: { period: string }) {
  const [loading, setLoading] = useState(false);

  async function handleGenerate() {
    if (
      !confirm(
        `Terbitkan otomatis tagihan sewa kos untuk seluruh kontrak aktif pada periode ${period}?`
      )
    )
      return;

    setLoading(true);
    try {
      const res = await generateMonthlyInvoices(period);
      alert(res.message);
    } catch (err: any) {
      alert(err.message || "Gagal membuat tagihan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleGenerate}
      disabled={loading}
      className="btn shadow-md inline-flex items-center gap-2"
    >
      <ZapIcon className="w-4 h-4" />
      {loading ? "Menerbitkan..." : "Generate Tagihan Bulan Ini"}
    </button>
  );
}

export function ManualInvoiceModal({
  contracts,
  currentPeriod,
  onClose,
}: {
  contracts: ActiveContract[];
  currentPeriod: string;
  onClose: () => void;
}) {
  const [selectedContractId, setSelectedContractId] = useState(
    contracts[0]?.id || ""
  );
  const selected = contracts.find((c) => c.id === selectedContractId);

  const [period, setPeriod] = useState(currentPeriod);
  const [rent, setRent] = useState(selected?.monthly_rent || 650000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const dueDay = selected?.due_day || 5;
  const defaultDueDate = `${period}-${String(dueDay).padStart(2, "0")}`;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);
    try {
      await createManualInvoice(fd);
      onClose();
    } catch (err: any) {
      setError(err.message || "Gagal membuat invoice.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="card w-full max-w-md bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl animate-in fade-in zoom-in-95 duration-150">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Buat Tagihan Manual</h2>
            <p className="text-xs text-slate-400">Terbitkan invoice khusus untuk penyewa tertentu</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-all"
            aria-label="Tutup"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-xs font-medium text-red-700 border border-red-100">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Pilih Kontrak / Penghuni *
            </label>
            <select
              name="contract_id"
              value={selectedContractId}
              onChange={(e) => {
                setSelectedContractId(e.target.value);
                const found = contracts.find((c) => c.id === e.target.value);
                if (found) setRent(found.monthly_rent);
              }}
              className="input mt-1.5 font-bold"
              required
            >
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  Kamar {c.rooms.code} — {c.profiles.full_name} ({c.contract_no})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Periode (Bulan) *
              </label>
              <input
                type="month"
                name="period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                required
                className="input mt-1.5 font-medium"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tgl Jatuh Tempo *
              </label>
              <input
                type="date"
                name="due_date"
                defaultValue={defaultDueDate}
                required
                className="input mt-1.5 font-medium"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Nominal Sewa Pokok (Rp) *
            </label>
            <input
              type="number"
              name="rent"
              value={rent}
              onChange={(e) => setRent(Number(e.target.value))}
              required
              className="input mt-1.5 font-bold text-emerald-600"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || contracts.length === 0}
              className="btn"
            >
              {loading ? "Menyimpan..." : "Terbitkan Invoice"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddInvoiceButton({
  contracts,
  currentPeriod,
}: {
  contracts: ActiveContract[];
  currentPeriod: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={contracts.length === 0}
        className="btn-secondary inline-flex items-center gap-2"
      >
        <PlusIcon className="w-4 h-4" />
        Tagihan Manual
      </button>
      {open && (
        <ManualInvoiceModal
          contracts={contracts}
          currentPeriod={currentPeriod}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function MarkPaidButton({
  invoiceId,
  invoiceNo,
}: {
  invoiceId: string;
  invoiceNo: string;
}) {
  const [loading, setLoading] = useState(false);

  async function handleMarkPaid() {
    if (
      !confirm(
        `Konfirmasi: Tandai tagihan ${invoiceNo} sebagai LUNAS (Pembayaran Tunai / Transfer Langsung)?`
      )
    )
      return;

    setLoading(true);
    try {
      await markAsPaid(invoiceId);
    } catch (err: any) {
      alert(err.message || "Gagal menandai lunas.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleMarkPaid}
      disabled={loading}
      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100 active:scale-95 transition-all ring-1 ring-emerald-600/20"
    >
      <CheckCircleIcon className="w-3.5 h-3.5" />
      {loading ? "..." : "Tandai Lunas"}
    </button>
  );
}
