"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  addContractAddon,
  createContract,
  deactivateContractAddon,
  extendContract,
  resendInvitation,
  terminateContract,
  type CreateContractResult,
  type ResendInvitationResult,
} from "./actions";
import {
  PlusIcon,
  CloseIcon,
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  SendIcon,
  ZapIcon,
} from "@/components/Icons";

interface RoomOption {
  id: string;
  code: string;
  price: number;
  wing: string;
  floor: number;
}

interface TenantOption {
  id: string;
  full_name: string;
  phone: string | null;
  telegram_username: string | null;
}

export interface AddonCatalogOption {
  id: string;
  name: string;
  monthly_price: number;
}

export interface ContractAddonRow {
  id: string;
  contract_id: string;
  addon_id: string;
  addon_name: string;
  price_snapshot: number;
  active_from: string;
  active_to: string | null;
}

function getDueDayFromDate(dateStr: string): number {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(day) || day < 1) return 1;
  return Math.min(day, 28);
}

function InvitationResultCard({
  title,
  contractNo,
  email,
  inviteUrl,
  emailSent,
  emailMessage,
  onClose,
}: {
  title: string;
  contractNo: string;
  email: string;
  inviteUrl: string;
  emailSent: boolean;
  emailMessage: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  async function handleCopy() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <div className="space-y-4">
      <div
        className={`flex items-start gap-3 rounded-2xl p-4 border text-xs ${
          emailSent
            ? "bg-emerald-50 border-emerald-200 text-emerald-900"
            : "bg-amber-50 border-amber-200 text-amber-900"
        }`}
      >
        {emailSent ? (
          <CheckCircleIcon className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
        ) : (
          <AlertTriangleIcon className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
        )}
        <div className="space-y-1">
          <div className="font-bold text-sm">{title}</div>
          <p className="leading-relaxed">{emailMessage}</p>
          {!emailSent && (
            <p className="leading-relaxed font-semibold">
              Email belum terkirim. Salin tautan di bawah dan kirimkan langsung kepada penghuni.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">No. Kontrak</span>
          <span className="font-mono font-bold text-slate-800">{contractNo}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Email Penghuni</span>
          <span className="font-semibold text-slate-800">{email}</span>
        </div>
        <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
          <span className="block font-bold text-slate-600 uppercase tracking-wider text-[10px]">
            Tautan Undangan Aktivasi (Berlaku 7 Hari)
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              onClick={(e) => e.currentTarget.select()}
              className="input py-2 text-xs font-mono text-slate-700 bg-white"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="btn-secondary shrink-0 py-2 px-3 text-xs"
            >
              {copied ? "Tersalin!" : "Salin"}
            </button>
          </div>
          {copyError && (
            <p className="text-[11px] text-amber-700">
              Tidak bisa menyalin otomatis. Pilih tautan pada kolom, lalu salin secara manual.
            </p>
          )}
        </div>
      </div>

      <div className="flex justify-end pt-2 border-t border-slate-100">
        <button type="button" onClick={onClose} className="btn">
          Selesai
        </button>
      </div>
    </div>
  );
}

export function ContractModal({
  rooms,
  tenants,
  addons,
  onClose,
}: {
  rooms: RoomOption[];
  tenants: TenantOption[];
  addons: AddonCatalogOption[];
  onClose: () => void;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [selectedRoomId, setSelectedRoomId] = useState(rooms[0]?.id || "");
  const [monthlyRent, setMonthlyRent] = useState<string>(
    String(rooms[0]?.price ?? 600000)
  );
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState("");
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [useExistingTenant, setUseExistingTenant] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Extract<
    CreateContractResult,
    { success: true }
  > | null>(null);

  const computedDueDay = getDueDayFromDate(startDate);

  const selectedAddonsTotal = addons
    .filter((a) => selectedAddonIds.includes(a.id))
    .reduce((sum, a) => sum + Number(a.monthly_price), 0);

  function toggleAddon(addonId: string) {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId]
    );
  }

  function handleRoomChange(newRoomId: string) {
    setSelectedRoomId(newRoomId);
    const room = rooms.find((r) => r.id === newRoomId);
    setMonthlyRent(String(room?.price ?? 600000));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);
    try {
      const res = await createContract(fd);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setResult(res);
    } catch (err: any) {
      setError(err.message || "Gagal membuat kontrak.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="card w-full max-w-lg bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {result ? "Kontrak & Undangan Dibuat" : "Buat Kontrak Sewa Baru"}
            </h2>
            <p className="text-xs text-slate-400">
              {result
                ? "Kontrak aktif, tagihan pertama terbit, dan token aktivasi disiapkan"
                : "Daftarkan sewa kamar dan kirim undangan aktivasi ke email penghuni"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-all"
            aria-label="Tutup"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {result ? (
          <InvitationResultCard
            title={`Kontrak ${result.contractNo} (Kamar ${result.roomCode}) aktif`}
            contractNo={result.contractNo}
            email={result.email}
            inviteUrl={result.inviteUrl}
            emailSent={result.emailSent}
            emailMessage={result.emailMessage}
            onClose={onClose}
          />
        ) : (
          <>
            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-xs font-medium text-red-700 border border-red-100 whitespace-pre-line">
                <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Pilih Kamar */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pilih Unit Kamar Kosong *
                </label>
                {rooms.length > 0 ? (
                  <select
                    name="room_id"
                    required
                    value={selectedRoomId}
                    onChange={(e) => handleRoomChange(e.target.value)}
                    className="input mt-1.5 font-bold text-slate-800"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        Kamar {r.code} (Lorong {r.wing}, Lt {r.floor}) — Rp{" "}
                        {Number(r.price).toLocaleString("id-ID")}/bln
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 border border-amber-200">
                    Semua kamar saat ini sudah berpenghuni. Tambahkan kamar baru terlebih dahulu.
                  </div>
                )}
              </div>

              {/* Form Informasi Penghuni */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    Informasi Penyewa
                  </span>
                  {tenants.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setUseExistingTenant(!useExistingTenant)}
                      className="text-xs text-emerald-600 font-bold hover:underline"
                    >
                      {useExistingTenant ? "+ Penghuni Baru" : "Pilih dari Daftar Penghuni"}
                    </button>
                  )}
                </div>

                {useExistingTenant && tenants.length > 0 ? (
                  <div>
                    <label className="text-xs font-medium text-slate-500">
                      Pilih Penghuni Terdaftar *
                    </label>
                    <select name="existing_tenant_id" className="input mt-1.5 font-medium">
                      {tenants.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name} ({t.phone || "No HP -"})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="text-xs font-medium text-slate-500">
                        Nama Lengkap Penyewa *
                      </label>
                      <input
                        name="tenant_name"
                        required={!useExistingTenant}
                        placeholder="Contoh: Budi Santoso"
                        className="input mt-1.5 font-medium"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-slate-500">
                          No. WhatsApp / HP
                        </label>
                        <input
                          name="phone"
                          placeholder="08123456789"
                          className="input mt-1.5"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-slate-500">
                          Username Telegram
                        </label>
                        <input
                          name="telegram"
                          placeholder="tanpa @"
                          className="input mt-1.5"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="text-xs font-medium text-slate-500">
                    Email Aktivasi Penghuni *
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="penghuni@email.com"
                    className="input mt-1.5 font-medium"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Tautan undangan aktivasi akun portal akan dikirim ke email ini.
                  </p>
                </div>
              </div>

              {/* Tanggal Sewa */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Tanggal Masuk (Mulai) *
                  </label>
                  <input
                    type="date"
                    name="start_date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    className="input mt-1.5 font-medium"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Tanggal Selesai (Opsional)
                  </label>
                  <input
                    type="date"
                    name="end_date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="input mt-1.5 font-medium text-slate-500"
                  />
                </div>
              </div>

              {/* Jatuh Tempo & Harga */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Tgl Jatuh Tempo (Otomatis)
                  </label>
                  <input
                    type="number"
                    name="due_day"
                    value={computedDueDay}
                    readOnly
                    className="input mt-1.5 font-bold bg-slate-50 text-slate-700 cursor-not-allowed"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Otomatis: min(tgl mulai, 28). Tagihan pertama H+5 dari tgl mulai.
                  </p>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Tarif Sewa / Bulan (Rp) *
                  </label>
                  <input
                    type="number"
                    name="monthly_rent"
                    step="10000"
                    min="1000"
                    value={monthlyRent}
                    onChange={(e) => setMonthlyRent(e.target.value)}
                    required
                    className="input mt-1.5 font-bold text-emerald-600"
                  />
                </div>
              </div>

              {/* Add-on Fasilitas Listrik */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 inline-flex items-center gap-1.5">
                    <ZapIcon className="w-3.5 h-3.5 text-amber-500" />
                    Add-on Fasilitas Listrik (Opsional)
                  </span>
                  {selectedAddonsTotal > 0 && (
                    <span className="text-xs font-bold text-emerald-700">
                      + Rp {selectedAddonsTotal.toLocaleString("id-ID")}/bln
                    </span>
                  )}
                </div>

                {addons.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {addons.map((addon) => {
                      const checked = selectedAddonIds.includes(addon.id);
                      return (
                        <label
                          key={addon.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs cursor-pointer transition-colors ${
                            checked
                              ? "border-emerald-400 bg-emerald-50/70 text-emerald-950"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium min-w-0">
                            <input
                              type="checkbox"
                              name="addon_ids"
                              value={addon.id}
                              checked={checked}
                              onChange={() => toggleAddon(addon.id)}
                              className="accent-emerald-600 rounded"
                            />
                            <span className="truncate">{addon.name}</span>
                          </span>
                          <span className="font-bold text-emerald-700 shrink-0 tabular-nums">
                            +Rp {Number(addon.monthly_price).toLocaleString("id-ID")}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Belum ada add-on aktif di katalog. Kelola melalui menu Katalog Add-on.
                  </p>
                )}

                <p className="text-[10px] text-slate-400">
                  Tarif add-on tersimpan sebagai snapshot dan mulai aktif pada tanggal masuk ({startDate}).
                </p>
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
                  disabled={loading || rooms.length === 0}
                  className="btn"
                >
                  {loading ? "Memproses..." : "Aktifkan & Kirim Undangan"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export function AddContractButton({
  rooms,
  tenants,
  addons,
}: {
  rooms: RoomOption[];
  tenants: TenantOption[];
  addons: AddonCatalogOption[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn shadow-md inline-flex items-center gap-2">
        <PlusIcon className="w-4 h-4" />
        Buat Kontrak Sewa Baru
      </button>
      {open && (
        <ContractModal
          rooms={rooms}
          tenants={tenants}
          addons={addons}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function ResendInvitationButton({
  contractId,
}: {
  contractId: string;
}) {
  const [loading, setLoading] = useState(false);
  const [modalResult, setModalResult] = useState<Extract<
    ResendInvitationResult,
    { success: true }
  > | null>(null);

  async function handleResend() {
    setLoading(true);
    try {
      const res = await resendInvitation(contractId);
      if ("error" in res) {
        alert(res.error);
        return;
      }
      setModalResult(res);
    } catch (err: any) {
      alert(err.message || "Gagal mengirim ulang undangan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleResend}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 active:scale-[0.98] transition-all duration-150 disabled:opacity-50"
      >
        <SendIcon className="w-3.5 h-3.5" />
        {loading ? "Mengirim..." : "Kirim Ulang Undangan"}
      </button>

      {modalResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                Status Kirim Ulang Undangan
              </h3>
              <button
                type="button"
                onClick={() => setModalResult(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                aria-label="Tutup"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
            <InvitationResultCard
              title="Token lama dinonaktifkan & undangan baru dibuat"
              contractNo={modalResult.contractNo}
              email={modalResult.email}
              inviteUrl={modalResult.inviteUrl}
              emailSent={modalResult.emailSent}
              emailMessage={modalResult.emailMessage}
              onClose={() => setModalResult(null)}
            />
          </div>
        </div>
      )}
    </>
  );
}

export function ExtendContractButton({
  contractId,
  contractNo,
  roomCode,
  startDate,
  currentEndDate,
}: {
  contractId: string;
  contractNo: string;
  roomCode: string;
  startDate: string;
  currentEndDate: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"open_ended" | "shift_date">(
    currentEndDate ? "shift_date" : "open_ended"
  );
  const [newEndDate, setNewEndDate] = useState(currentEndDate || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const minExtensionDate = currentEndDate
    ? new Date(Date.parse(`${currentEndDate}T00:00:00Z`) + 86_400_000)
        .toISOString()
        .slice(0, 10)
    : startDate;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccessMsg("");

    const fd = new FormData();
    fd.set("contract_id", contractId);
    fd.set("extend_mode", mode);
    if (mode === "shift_date") {
      fd.set("new_end_date", newEndDate);
    }

    try {
      const res = await extendContract(fd);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setSuccessMsg(res.message);
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Gagal memperpanjang kontrak.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setSuccessMsg("");
          setMode(currentEndDate ? "shift_date" : "open_ended");
          setNewEndDate(currentEndDate || "");
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 active:scale-[0.98] transition-all duration-150"
      >
        <CalendarIcon className="w-3.5 h-3.5" />
        Perpanjang Kontrak
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Perpanjang Kontrak Sewa
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  {contractNo} • Kamar {roomCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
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

            {successMsg ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 border border-emerald-200">
                  <CheckCircleIcon className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  <span className="leading-relaxed">{successMsg}</span>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="btn"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-xs space-y-1 text-slate-600">
                  <div>
                    Mulai sewa: <b className="text-slate-800">{startDate}</b>
                  </div>
                  <div>
                    Berakhir saat ini:{" "}
                    <b className="text-slate-800">
                      {currentEndDate ?? "Terbuka (Tanpa Batas Waktu)"}
                    </b>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="extend_mode"
                      value="open_ended"
                      checked={mode === "open_ended"}
                      onChange={() => setMode("open_ended")}
                      className="mt-0.5 accent-emerald-600"
                    />
                    <div>
                      <div className="font-bold text-slate-800">
                        Opsi A: Sewa berlanjut tanpa batas waktu (Open-ended)
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Mengosongkan tanggal selesai sehingga kontrak terus diperpanjang otomatis tiap bulan.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="extend_mode"
                      value="shift_date"
                      checked={mode === "shift_date"}
                      onChange={() => setMode("shift_date")}
                      className="mt-0.5 accent-emerald-600"
                    />
                    <div className="flex-1">
                      <div className="font-bold text-slate-800">
                        Opsi B: Geser tanggal berakhir ke tanggal lebih maju
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Tetapkan tanggal selesai baru (tidak boleh bentrok dengan kontrak lain atau tagihan terbit).
                      </div>
                      {mode === "shift_date" && (
                        <input
                          type="date"
                          required
                          min={minExtensionDate}
                          value={newEndDate}
                          onChange={(e) => setNewEndDate(e.target.value)}
                          className="input mt-2.5 font-medium"
                        />
                      )}
                    </div>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="btn-secondary"
                  >
                    Batal
                  </button>
                  <button type="submit" disabled={loading} className="btn">
                    {loading ? "Menyimpan..." : "Simpan Perpanjangan"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function TerminateContractButton({
  contractId,
  contractNo,
  roomCode,
  startDate,
  currentEndDate,
}: {
  contractId: string;
  contractNo: string;
  roomCode: string;
  startDate: string;
  currentEndDate: string | null;
}) {
  const router = useRouter();
  const todayWib = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });
  const defaultEndDate = todayWib >= startDate ? todayWib : startDate;

  const [open, setOpen] = useState(false);
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccessMsg("");

    const fd = new FormData();
    fd.set("contract_id", contractId);
    fd.set("end_date", endDate);

    try {
      const res = await terminateContract(fd);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setSuccessMsg(res.message);
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Gagal mengakhiri kontrak.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setSuccessMsg("");
          setEndDate(defaultEndDate);
          setOpen(true);
        }}
        className="btn-ghost"
      >
        Akhiri Kontrak
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Akhiri Kontrak Sewa
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  {contractNo} • Kamar {roomCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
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

            {successMsg ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 border border-emerald-200">
                  <CheckCircleIcon className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  <span className="leading-relaxed">{successMsg}</span>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="btn"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-xs space-y-1 text-slate-600">
                  <div>
                    Mulai sewa: <b className="text-slate-800">{startDate}</b>
                  </div>
                  <div>
                    Berakhir saat ini:{" "}
                    <b className="text-slate-800">
                      {currentEndDate ?? "Terbuka (Bulanan)"}
                    </b>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Hari Terakhir Aktif (Inklusif) *
                  </label>
                  <input
                    type="date"
                    name="end_date"
                    required
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="input mt-1.5 font-medium"
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                    Jika tanggal yang dipilih adalah hari ini ({todayWib}) atau sebelumnya,
                    kontrak langsung berakhir dan kamar kembali Kosong. Riwayat tagihan lama tetap dapat diakses penghuni.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="btn-secondary"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {loading ? "Memproses..." : "Simpan & Akhiri Kontrak"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function ManageContractAddonsButton({
  contractId,
  contractNo,
  roomCode,
  startDate,
  endDate,
  catalogAddons,
  contractAddons,
}: {
  contractId: string;
  contractNo: string;
  roomCode: string;
  startDate: string;
  endDate: string | null;
  catalogAddons: AddonCatalogOption[];
  contractAddons: ContractAddonRow[];
}) {
  const router = useRouter();
  const todayWib = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });
  const defaultDate = todayWib >= startDate ? todayWib : startDate;

  const [open, setOpen] = useState(false);
  const [selectedAddonId, setSelectedAddonId] = useState("");
  const [activeFrom, setActiveFrom] = useState(defaultDate);
  const [deactivateDates, setDeactivateDates] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const activeItems = contractAddons.filter((ca) => ca.active_to === null);
  const inactiveItems = contractAddons.filter((ca) => ca.active_to !== null);

  const availableToAdd = catalogAddons.filter(
    (ca) => !contractAddons.find((cca) => cca.addon_id === ca.id && cca.active_to === null)
  );

  async function handleAddAddon(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setFeedback("");

    const fd = new FormData();
    fd.set("contract_id", contractId);
    fd.set("addon_id", selectedAddonId);
    fd.set("active_from", activeFrom);

    try {
      const res = await addContractAddon(fd);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setFeedback(res.message);
      setSelectedAddonId("");
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Gagal menambah add-on.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDeactivate(row: ContractAddonRow) {
    const activeTo =
      deactivateDates[row.id] ||
      (todayWib >= row.active_from ? todayWib : row.active_from);

    setLoading(true);
    setError("");
    setFeedback("");

    const fd = new FormData();
    fd.set("contract_addon_id", row.id);
    fd.set("active_to", activeTo);

    try {
      const res = await deactivateContractAddon(fd);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setFeedback(res.message);
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Gagal menonaktifkan add-on.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setFeedback("");
          setSelectedAddonId(availableToAdd[0]?.id || "");
          setActiveFrom(defaultDate);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 active:scale-[0.98] transition-all duration-150"
      >
        <ZapIcon className="w-3.5 h-3.5" />
        Kelola Add-on
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="card w-full max-w-lg bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Kelola Add-on Kontrak
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  {contractNo} • Kamar {roomCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                aria-label="Tutup"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-600">
              Perubahan add-on mid-contract hanya dilakukan oleh pemilik setelah konfirmasi penghuni.{" "}
              <b>Tagihan yang sudah terbit tidak diubah.</b>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700 border border-red-100">
                <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {feedback && (
              <div className="mb-4 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800 border border-emerald-200">
                <CheckCircleIcon className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{feedback}</span>
              </div>
            )}

            {/* Add-on Aktif */}
            <div className="space-y-2.5 mb-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Add-on Aktif ({activeItems.length})
              </h4>

              {activeItems.length === 0 ? (
                <p className="text-xs text-slate-400 italic">
                  Belum ada add-on aktif pada kontrak ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeItems.map((item) => {
                    const defaultTo =
                      todayWib >= item.active_from ? todayWib : item.active_from;
                    const dateVal = deactivateDates[item.id] ?? defaultTo;

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="text-xs">
                          <div className="font-bold text-slate-800">
                            {item.addon_name}
                          </div>
                          <div className="text-slate-500">
                            Snapshot: Rp{" "}
                            {Number(item.price_snapshot).toLocaleString("id-ID")}
                            /bln • Aktif sejak {item.active_from}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            min={item.active_from}
                            max={endDate ?? undefined}
                            value={dateVal}
                            onChange={(e) =>
                              setDeactivateDates((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="input py-1.5 px-2 text-xs w-36"
                            aria-label={`Tanggal nonaktif ${item.addon_name}`}
                          />
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleDeactivate(item)}
                            className="btn-ghost shrink-0"
                          >
                            Nonaktifkan
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tambah Add-on Baru (Mid-Contract) */}
            <form
              onSubmit={handleAddAddon}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Tambah Add-on (Mid-Contract)
              </h4>

              {availableToAdd.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-500">
                        Pilih Add-on Katalog *
                      </label>
                      <select
                        value={selectedAddonId}
                        onChange={(e) => setSelectedAddonId(e.target.value)}
                        required
                        className="input mt-1 text-xs font-semibold"
                      >
                        <option value="">-- Pilih Add-on --</option>
                        {availableToAdd.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} (+Rp{" "}
                            {Number(a.monthly_price).toLocaleString("id-ID")}/bln)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-500">
                        Berlaku Mulai *
                      </label>
                      <input
                        type="date"
                        required
                        min={startDate}
                        max={endDate ?? undefined}
                        value={activeFrom}
                        onChange={(e) => setActiveFrom(e.target.value)}
                        className="input mt-1 text-xs font-medium"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={loading || !selectedAddonId}
                      className="btn py-2 text-xs"
                    >
                      {loading ? "Menyimpan..." : "+ Tambah Add-on"}
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  Semua item katalog aktif sudah terpasang pada kontrak ini.
                </p>
              )}
            </form>

            {/* Riwayat Add-on Nonaktif */}
            {inactiveItems.length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Riwayat Add-on Nonaktif
                </h4>
                <div className="space-y-1.5 text-xs text-slate-500">
                  {inactiveItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <span>
                        {item.addon_name} (Rp{" "}
                        {Number(item.price_snapshot).toLocaleString("id-ID")}/bln)
                      </span>
                      <span className="font-mono text-[11px]">
                        {item.active_from} s/d {item.active_to}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn-secondary"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
