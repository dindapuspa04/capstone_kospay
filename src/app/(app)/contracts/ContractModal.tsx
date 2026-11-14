"use client";

import { useState } from "react";
import { createContract, terminateContract } from "./actions";
import { PlusIcon, CloseIcon, AlertTriangleIcon } from "@/components/Icons";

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

export function ContractModal({
  rooms,
  tenants,
  onClose,
}: {
  rooms: RoomOption[];
  tenants: TenantOption[];
  onClose: () => void;
}) {
  const [selectedRoomId, setSelectedRoomId] = useState(rooms[0]?.id || "");
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId);

  const [useExistingTenant, setUseExistingTenant] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const todayStr = new Date().toISOString().slice(0, 10);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);
    try {
      const res = await createContract(fd);
      if (res?.error) {
        setError(res.error);
        return;
      }
      onClose();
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
            <h2 className="text-xl font-bold text-slate-900">Buat Kontrak Sewa Baru</h2>
            <p className="text-xs text-slate-400">Daftarkan sewa kamar untuk penghuni baru atau lama</p>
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
                onChange={(e) => setSelectedRoomId(e.target.value)}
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
                  Pilih Penghuni Terdaftar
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
                defaultValue={todayStr}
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
                className="input mt-1.5 font-medium text-slate-500"
              />
            </div>
          </div>

          {/* Jatuh Tempo & Harga */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tgl Jatuh Tempo (1-28) *
              </label>
              <input
                type="number"
                name="due_day"
                min="1"
                max="28"
                defaultValue="5"
                required
                className="input mt-1.5 font-bold"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Dibatasi tgl 28 untuk bulan pendek.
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
                min="0"
                defaultValue={selectedRoom ? selectedRoom.price : 650000}
                required
                className="input mt-1.5 font-bold text-emerald-600"
              />
            </div>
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
              {loading ? "Memproses..." : "Aktifkan Kontrak Sewa"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddContractButton({
  rooms,
  tenants,
}: {
  rooms: RoomOption[];
  tenants: TenantOption[];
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
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function TerminateContractButton({
  contractId,
  roomId,
  contractNo,
}: {
  contractId: string;
  roomId: string;
  contractNo: string;
}) {
  const [loading, setLoading] = useState(false);

  async function handleTerminate() {
    if (
      !confirm(
        `Konfirmasi: Akhiri kontrak ${contractNo}? Status kamar akan kembali Kosong & siap disewakan kembali.`
      )
    )
      return;

    setLoading(true);
    try {
      const res = await terminateContract(contractId, roomId);
      if (res?.error) {
        alert(res.error);
      }
    } catch (err: any) {
      alert(err.message || "Gagal mengakhiri kontrak.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleTerminate}
      disabled={loading}
      className="btn-ghost"
    >
      {loading ? "..." : "Akhiri Kontrak"}
    </button>
  );
}
