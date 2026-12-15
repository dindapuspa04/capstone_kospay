"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createAddon, toggleAddonStatus, updateAddon } from "./actions";
import {
  AlertTriangleIcon,
  CloseIcon,
  EditIcon,
  PlusIcon,
} from "@/components/Icons";

export interface AddonCatalogItem {
  id: string;
  name: string;
  monthly_price: number;
  is_active: boolean;
  created_at: string;
}

export function AddonFormModal({
  addon,
  onClose,
}: {
  addon?: AddonCatalogItem | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEdit = Boolean(addon);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);
    try {
      const res = isEdit ? await updateAddon(fd) : await createAddon(fd);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      router.refresh();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat menyimpan add-on.");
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
              {isEdit ? `Edit Add-on: ${addon?.name}` : "Tambah Add-on Baru"}
            </h2>
            <p className="text-xs text-slate-400">
              {isEdit
                ? "Perbarui nama, tarif tambahan bulanan, atau status aktif"
                : "Tambahkan fasilitas listrik tambahan ke katalog"}
            </p>
          </div>
          <button
            type="button"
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
          {isEdit && addon && <input type="hidden" name="id" value={addon.id} />}

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Nama Fasilitas Add-on *
            </label>
            <input
              name="name"
              required
              minLength={2}
              maxLength={80}
              defaultValue={addon?.name ?? ""}
              placeholder="Misal: AC, Kulkas, Rice cooker"
              className="input mt-1.5 font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tarif Tambahan / Bulan (Rp) *
            </label>
            <input
              name="monthly_price"
              type="number"
              min="0"
              step="5000"
              required
              defaultValue={addon ? Number(addon.monthly_price) : 50000}
              className="input mt-1.5 font-bold text-emerald-600"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Nominal bulat per bulan (misal: 50000 untuk Rp50.000/bulan).
            </p>
          </div>

          {isEdit && addon && (
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Status Katalog
              </label>
              <select
                name="is_active"
                defaultValue={addon.is_active ? "true" : "false"}
                className="input mt-1.5 font-medium"
              >
                <option value="true">Aktif (Dapat dipilih di kontrak)</option>
                <option value="false">Nonaktif (Disembunyikan dari pilihan baru)</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
            >
              Batal
            </button>
            <button type="submit" disabled={loading} className="btn">
              {loading
                ? "Menyimpan..."
                : isEdit
                ? "Simpan Perubahan"
                : "Tambah ke Katalog"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddAddonButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn shadow-md inline-flex items-center gap-2"
      >
        <PlusIcon className="w-4 h-4" />
        Tambah Add-on
      </button>
      {open && <AddonFormModal onClose={() => setOpen(false)} />}
    </>
  );
}

export function AddonRowActions({ addon }: { addon: AddonCatalogItem }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [toggling, setToggling] = useState(false);

  async function handleToggleStatus() {
    if (
      addon.is_active &&
      !confirm(
        `Nonaktifkan add-on "${addon.name}" dari katalog? Item yang dinonaktifkan tidak akan muncul untuk kontrak baru.`
      )
    ) {
      return;
    }

    setToggling(true);
    try {
      const res = await toggleAddonStatus(addon.id, !addon.is_active);
      if ("error" in res) {
        alert(res.error);
        return;
      }
      router.refresh();
    } catch (err: any) {
      alert(err?.message || "Gagal mengubah status add-on.");
    } finally {
      setToggling(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all"
        >
          <EditIcon className="w-3.5 h-3.5" />
          Edit
        </button>

        <button
          type="button"
          onClick={handleToggleStatus}
          disabled={toggling}
          className={
            addon.is_active
              ? "btn-ghost disabled:opacity-50"
              : "inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-all disabled:opacity-50"
          }
        >
          {toggling
            ? "Memproses..."
            : addon.is_active
            ? "Nonaktifkan"
            : "Aktifkan"}
        </button>
      </div>

      {editOpen && (
        <AddonFormModal addon={addon} onClose={() => setEditOpen(false)} />
      )}
    </>
  );
}
