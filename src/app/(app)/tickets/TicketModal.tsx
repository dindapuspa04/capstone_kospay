"use client";

import { useState } from "react";
import { createTicket, updateTicketStatus } from "./actions";
import {
  PlusIcon,
  WrenchIcon,
  CloseIcon,
  AlertTriangleIcon,
} from "@/components/Icons";

interface RoomOption {
  id: string;
  code: string;
}

interface TicketItem {
  id: string;
  ticket_no: string;
  title: string;
  status: string;
  technician: string | null;
  cost: number | null;
  owner_note: string | null;
}

export function CreateTicketModal({
  rooms,
  onClose,
}: {
  rooms: RoomOption[];
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);
    try {
      await createTicket(fd);
      onClose();
    } catch (err: any) {
      setError(err.message || "Gagal membuat tiket.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="card w-full max-w-md bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl animate-in fade-in zoom-in-95 duration-150">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Buat Tiket Keluhan / Perbaikan</h2>
            <p className="text-xs text-slate-400">Laporkan kendala fasilitas di kamar atau area kos</p>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Lokasi / Kamar
              </label>
              <select name="room_id" className="input mt-1.5 font-bold">
                <option value="">Fasilitas Umum</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Kamar {r.code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Kategori Masalah *
              </label>
              <select name="category" required className="input mt-1.5 font-medium">
                <option value="AC & Pendingin">AC & Pendingin</option>
                <option value="Kelistrikan & Lampu">Kelistrikan & Lampu</option>
                <option value="Saluran Air & Kran">Saluran Air & Kran</option>
                <option value="Internet / WiFi">Internet / WiFi</option>
                <option value="Kerusakan Perabot">Kerusakan Perabot</option>
                <option value="Kebersihan">Kebersihan</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tingkat Prioritas *
            </label>
            <select name="priority" defaultValue="sedang" className="input mt-1.5 font-medium">
              <option value="rendah">🟢 Rendah (Bisa ditunda)</option>
              <option value="sedang">🔵 Sedang (Perlu segera dicek)</option>
              <option value="tinggi">🟠 Tinggi (Mendesak)</option>
              <option value="darurat">🔴 Darurat (Air mati / listrik padam)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Judul Keluhan / Kerusakan *
            </label>
            <input
              name="title"
              required
              placeholder="Misal: AC bocor air menetes di kasur"
              className="input mt-1.5 font-medium"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Deskripsi Detail
            </label>
            <textarea
              name="description"
              rows={3}
              placeholder="Jelaskan detail kendala yang dialami secara rinci..."
              className="input mt-1.5 text-xs"
            ></textarea>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
            >
              Batal
            </button>
            <button type="submit" disabled={loading} className="btn">
              {loading ? "Menyimpan..." : "Kirim Tiket Keluhan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function UpdateTicketModal({
  ticket,
  onClose,
}: {
  ticket: TicketItem;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);
    try {
      await updateTicketStatus(fd);
      onClose();
    } catch (err: any) {
      setError(err.message || "Gagal mengupdate tiket.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="card w-full max-w-md bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl animate-in fade-in zoom-in-95 duration-150">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Tindak Lanjuti Tiket</h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              {ticket.ticket_no} • {ticket.title}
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

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-xs font-medium text-red-700 border border-red-100">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="hidden" name="ticket_id" value={ticket.id} />

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Status Pengerjaan *
            </label>
            <select
              name="status"
              defaultValue={ticket.status}
              className="input mt-1.5 font-bold"
            >
              <option value="dilaporkan">🟡 Dilaporkan (Menunggu Teknisi)</option>
              <option value="diproses">🔵 Sedang Diproses (Teknisi Bertugas)</option>
              <option value="selesai">🟢 Selesai (Perbaikan Tuntas)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Nama Teknisi / Petugas
            </label>
            <input
              name="technician"
              defaultValue={ticket.technician || ""}
              placeholder="Misal: Pak Joko (Teknisi AC)"
              className="input mt-1.5 font-medium"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Biaya Perbaikan (Rp)
            </label>
            <input
              type="number"
              name="cost"
              min="0"
              step="5000"
              defaultValue={ticket.cost || 0}
              className="input mt-1.5 font-bold text-emerald-600"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Catatan Pemilik
            </label>
            <textarea
              name="owner_note"
              rows={3}
              maxLength={1000}
              defaultValue={ticket.owner_note || ""}
              placeholder="Catatan tindak lanjut untuk penghuni"
              className="input mt-1.5 text-xs"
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
            <button type="submit" disabled={loading} className="btn">
              {loading ? "Menyimpan..." : "Simpan Tindak Lanjut"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddTicketButton({ rooms }: { rooms: RoomOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn shadow-md inline-flex items-center gap-2">
        <PlusIcon className="w-4 h-4" />
        Buat Tiket Keluhan Baru
      </button>
      {open && <CreateTicketModal rooms={rooms} onClose={() => setOpen(false)} />}
    </>
  );
}

export function TicketCardAction({ ticket }: { ticket: TicketItem }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 font-bold text-emerald-600 hover:text-emerald-700 text-xs"
      >
        <WrenchIcon className="w-3.5 h-3.5" />
        Tindak Lanjut / Selesaikan
      </button>
      {open && <UpdateTicketModal ticket={ticket} onClose={() => setOpen(false)} />}
    </>
  );
}
