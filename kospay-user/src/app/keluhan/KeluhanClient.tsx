"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  ALLOWED_PROOF_MIME_TYPES,
  MAX_PROOF_BYTES,
} from "@/lib/payment-upload";
import { createTenantTicketAction } from "./actions";

const CATEGORIES = [
  "Listrik",
  "Air",
  "WiFi",
  "Fasilitas Kamar",
  "AC & Pendingin",
  "Kebersihan",
  "Lainnya",
] as const;

export function CreateTicketButton({ roomCode }: { roomCode: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [priority, setPriority] = useState("sedang");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function resetForm() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCategory(CATEGORIES[0]);
    setPriority("sedang");
    setTitle("");
    setDescription("");
    setPhoto(null);
    setPreviewUrl(null);
    setError(null);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0] ?? null;

    if (!file) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPhoto(null);
      setPreviewUrl(null);
      return;
    }

    if (
      !ALLOWED_PROOF_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_PROOF_MIME_TYPES)[number]
      )
    ) {
      e.target.value = "";
      setError("Foto bukti harus berformat JPG atau PNG.");
      return;
    }

    if (file.size > MAX_PROOF_BYTES) {
      e.target.value = "";
      setError("Ukuran foto bukti maksimal 5 MB.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError("Judul keluhan minimal 3 karakter.");
      return;
    }

    setIsSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("category", category);
      fd.set("priority", priority);
      fd.set("title", title.trim());
      fd.set("description", description.trim());
      if (photo) {
        fd.set("photo", photo);
      }

      const res = await createTenantTicketAction(fd);
      if (res.error) {
        setError(res.error);
        setIsSubmitting(false);
        return;
      }

      resetForm();
      setOpen(false);
      setSuccessMsg(
        `Keluhan ${res.ticketNo ?? ""} berhasil dikirim dan berstatus Dilaporkan.`
      );
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Gagal mengirim tiket keluhan.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            setSuccessMsg(null);
            setOpen(true);
          }}
          className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white text-base font-semibold flex items-center justify-center gap-2 transition-all dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>Buat Tiket Keluhan Baru</span>
        </button>

        {successMsg && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200"
          >
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-ticket-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-sm p-0 sm:p-4"
        >
          <div className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 bg-[#FAF9F7] dark:bg-[#171C1A] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-3">
              <div>
                <h2
                  id="create-ticket-title"
                  className="text-lg font-bold text-stone-900 dark:text-stone-100"
                >
                  Buat Tiket Keluhan Baru
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {roomCode
                    ? `Dilaporkan untuk Kamar ${roomCode}`
                    : "Laporan kendala fasilitas kos"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setOpen(false);
                }}
                aria-label="Tutup form keluhan"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 dark:text-stone-400 dark:hover:bg-stone-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-3 text-sm font-medium text-rose-800 dark:text-rose-200"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="ticket-category"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    Kategori *
                  </label>
                  <select
                    id="ticket-category"
                    name="category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] px-3 text-sm text-stone-900 dark:text-stone-100 focus:border-teal-600 focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="ticket-priority"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    Prioritas
                  </label>
                  <select
                    id="ticket-priority"
                    name="priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] px-3 text-sm text-stone-900 dark:text-stone-100 focus:border-teal-600 focus:outline-none"
                  >
                    <option value="rendah">Rendah</option>
                    <option value="sedang">Sedang</option>
                    <option value="tinggi">Tinggi</option>
                    <option value="darurat">Darurat</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ticket-title"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Judul Keluhan *
                </label>
                <input
                  id="ticket-title"
                  name="title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Lampu kamar mandi mati"
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] px-3.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ticket-description"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Deskripsi Masalah
                </label>
                <textarea
                  id="ticket-description"
                  name="description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ceritakan detail kendala agar teknisi mudah menyiapkan perbaikan..."
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] p-3 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ticket-photo"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Foto Bukti (Opsional · JPG/PNG maks 5 MB)
                </label>

                {!previewUrl ? (
                  <label
                    htmlFor="ticket-photo"
                    className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] px-3 py-3 text-sm font-medium text-stone-700 dark:text-stone-300 cursor-pointer hover:border-teal-600"
                  >
                    <ImagePlus className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    <span>Pilih Foto Keluhan</span>
                    <input
                      id="ticket-photo"
                      name="photo"
                      type="file"
                      accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                ) : (
                  <div className="space-y-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Pratinjau foto keluhan"
                      className="w-full max-h-44 object-contain rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900"
                    />
                    <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
                      <span className="truncate">{photo?.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (previewUrl) URL.revokeObjectURL(previewUrl);
                          setPhoto(null);
                          setPreviewUrl(null);
                        }}
                        className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setOpen(false);
                  }}
                  className="flex-1 min-h-[46px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] text-sm font-semibold text-stone-700 dark:text-stone-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 min-h-[46px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Mengirim...</span>
                    </>
                  ) : (
                    <span>Kirim Keluhan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
