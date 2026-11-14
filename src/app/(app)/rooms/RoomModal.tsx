"use client";

import { useState } from "react";
import { createRoom, updateRoom, deleteRoom } from "./actions";
import {
  PlusIcon,
  EditIcon,
  TrashIcon,
  CloseIcon,
  AlertTriangleIcon,
} from "@/components/Icons";

interface Room {
  id: string;
  code: string;
  wing: string;
  floor: number;
  price: number;
  status: string;
  facilities: string[] | null;
}

export function RoomModal({
  room,
  onClose,
}: {
  room?: Room | null;
  onClose: () => void;
}) {
  const isEdit = !!room;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const defaultFacilities = room?.facilities ? room.facilities.join(", ") : "AC, Kasur Springbed, Lemari, WiFi, KM Dalam";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);
    try {
      const res = isEdit ? await updateRoom(fd) : await createRoom(fd);
      if (res?.error) {
        setError(res.error);
        return;
      }
      onClose();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="card w-full max-w-md bg-white p-6 shadow-2xl border border-slate-100 rounded-3xl animate-in fade-in zoom-in-95 duration-150">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {isEdit ? `Edit Kamar ${room.code}` : "Tambah Kamar Baru"}
            </h2>
            <p className="text-xs text-slate-400">
              {isEdit ? "Perbarui tarif, fasilitas, atau status kamar" : "Daftarkan unit kamar baru ke sistem"}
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
          {isEdit && <input type="hidden" name="id" value={room.id} />}

          {!isEdit && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Nomor / Kode Kamar *
                </label>
                <input
                  name="code"
                  required
                  placeholder="Misal: A08"
                  className="input mt-1.5 uppercase font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Lorong / Sayap *
                </label>
                <select name="wing" required className="input mt-1.5 font-medium">
                  <option value="A">Lorong A (Lantai 1)</option>
                  <option value="B">Lorong B (Lantai 2)</option>
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {!isEdit ? (
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Lantai Gedung *
                </label>
                <input
                  name="floor"
                  type="number"
                  min="1"
                  max="10"
                  defaultValue="1"
                  required
                  className="input mt-1.5 font-medium"
                />
              </div>
            ) : (
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Status Kamar
                </label>
                <select
                  name="status"
                  defaultValue={room.status}
                  className="input mt-1.5 font-medium"
                >
                  <option value="kosong">Kosong (Siap Huni)</option>
                  <option value="terisi">Terisi</option>
                  <option value="pemeliharaan">Pemeliharaan (Perbaikan)</option>
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tarif Bulanan (Rp) *
              </label>
              <input
                name="price"
                type="number"
                step="10000"
                min="0"
                defaultValue={room ? room.price : 650000}
                required
                className="input mt-1.5 font-bold text-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Fasilitas Kamar (Pisahkan dengan koma)
            </label>
            <input
              name="facilities"
              defaultValue={defaultFacilities}
              placeholder="AC, WiFi, Kasur, Kamar Mandi Dalam"
              className="input mt-1.5 text-xs"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Contoh: AC, WiFi, Kasur Springbed, Lemari, Balkon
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
              disabled={loading}
              className="btn inline-flex items-center gap-1.5"
            >
              {loading ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "+ Daftarkan Kamar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RoomCardActions({ room }: { room: Room }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!confirm(`Yakin ingin menghapus data kamar ${room.code}? Tindakan ini permanen.`)) return;
    setDeleting(true);
    try {
      const res = await deleteRoom(room.id);
      if (res?.error) {
        alert(res.error);
      }
    } catch (e: any) {
      alert(e.message || "Gagal menghapus kamar.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
        <button
          onClick={() => setEditing(true)}
          className="font-bold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1.5"
        >
          <EditIcon className="w-3.5 h-3.5" />
          Edit Kamar
        </button>
        {room.status === "kosong" && (
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="text-red-500 hover:text-red-700 font-medium inline-flex items-center gap-1.5"
          >
            <TrashIcon className="w-3.5 h-3.5" />
            {deleting ? "Menghapus..." : "Hapus"}
          </button>
        )}
      </div>

      {editing && <RoomModal room={room} onClose={() => setEditing(false)} />}
    </>
  );
}

export function AddRoomButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn shadow-md inline-flex items-center gap-2">
        <PlusIcon className="w-4 h-4" />
        Tambah Kamar Baru
      </button>
      {open && <RoomModal onClose={() => setOpen(false)} />}
    </>
  );
}
