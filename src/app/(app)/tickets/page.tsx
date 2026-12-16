import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rupiah } from "@/lib/fine";
import { AddTicketButton, TicketCardAction } from "./TicketModal";
import {
  TagIcon,
  MapPinIcon,
  UserIcon,
  WrenchIcon,
  CalendarIcon,
  SparklesIcon,
  FilterIcon,
} from "@/components/Icons";

export const dynamic = "force-dynamic";

const statusColor: Record<string, { badge: string; dot: string }> = {
  dilaporkan: {
    badge: "bg-amber-50 text-amber-700 ring-amber-600/20",
    dot: "bg-amber-500",
  },
  diproses: {
    badge: "bg-sky-50 text-sky-700 ring-sky-600/20",
    dot: "bg-sky-500",
  },
  selesai: {
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
};

const priorityColor: Record<string, string> = {
  rendah: "bg-slate-100 text-slate-600",
  sedang: "bg-blue-50 text-blue-700 ring-1 ring-blue-600/20",
  tinggi: "bg-orange-50 text-orange-700 ring-1 ring-orange-600/20 font-bold",
  darurat: "bg-red-50 text-red-700 ring-1 ring-red-600/20 font-black animate-pulse",
};

const LEGACY_PHOTO_TAG = /\n*\[Foto Bukti:\s*([^\]]+)\]\s*$/;

export default async function Tickets({
  searchParams,
}: {
  searchParams: { s?: string };
}) {
  const sb = supabaseServer();
  const storage = supabaseAdmin();

  let q = sb
    .from("tickets")
    .select("*,rooms(code),profiles(full_name)")
    .order("created_at", { ascending: false });

  if (searchParams.s) {
    q = q.eq("status", searchParams.s);
  }

  const [{ data: tickets }, { data: rooms }] = await Promise.all([
    q,
    sb.from("rooms").select("id,code").order("code"),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Keluhan & Perawatan Fasilitas
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Total {tickets?.length ?? 0} tiket keluhan tercatat di sistem
          </p>
        </div>
        <AddTicketButton rooms={rooms ?? []} />
      </div>

      {/* Filter Bar */}
      <form className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <FilterIcon className="w-4 h-4 text-emerald-600" />
          <span>Filter Status Tiket:</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            name="s"
            defaultValue={searchParams.s || ""}
            className="input w-52 font-medium"
          >
            <option value="">Semua Status</option>
            <option value="dilaporkan">Dilaporkan</option>
            <option value="diproses">Sedang Diproses</option>
            <option value="selesai">Selesai</option>
          </select>
          <button className="btn px-4 inline-flex items-center gap-1.5">
            <FilterIcon className="w-3.5 h-3.5" />
            Filter
          </button>
        </div>
      </form>

      {/* Tickets Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {tickets?.map(async (ticket: any) => {
          const st = statusColor[ticket.status] || statusColor.dilaporkan;
          const legacyPhoto = ticket.description?.match(LEGACY_PHOTO_TAG)?.[1];
          const description = ticket.description?.replace(LEGACY_PHOTO_TAG, "").trim();
          const photoPath = (ticket.photo_url || legacyPhoto) as string | null;
          let photoUrl = photoPath?.startsWith("http") ? photoPath : null;

          if (photoPath && !photoUrl) {
            const { data: signedPhoto, error: photoError } = await storage.storage
              .from("receipts")
              .createSignedUrl(photoPath, 600);
            if (photoError) {
              throw new Error("Gagal memuat foto tiket: " + photoError.message);
            }
            photoUrl = signedPhoto.signedUrl;
          }

          return (
            <div
              key={ticket.id}
              className="card p-6 flex flex-col justify-between space-y-4 hover:-translate-y-1 transition-all duration-200"
            >
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-slate-400">
                    {ticket.ticket_no}
                  </span>
                  <div className="flex gap-2">
                    <span
                      className={`badge ${
                        priorityColor[ticket.priority] || "bg-slate-100"
                      }`}
                    >
                      PRIORITAS: {ticket.priority?.toUpperCase()}
                    </span>
                    <span className={`badge ring-1 ${st.badge}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`}></span>
                      {ticket.status?.toUpperCase()}
                    </span>
                  </div>
                </div>

                <h3 className="mt-3 text-xl font-bold text-slate-900 tracking-tight">
                  {ticket.title}
                </h3>
                {description && (
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {description}
                  </p>
                )}

                {photoUrl && (
                  <a
                    href={photoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Lihat foto bukti
                  </a>
                )}

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 font-medium">
                    <TagIcon className="w-3.5 h-3.5 text-slate-500" />
                    {ticket.category || "Fasilitas"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 font-bold">
                    <MapPinIcon className="w-3.5 h-3.5 text-slate-500" />
                    {ticket.rooms?.code ? `Kamar ${ticket.rooms.code}` : "Fasilitas Umum"}
                  </span>
                  {ticket.profiles?.full_name && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600">
                      <UserIcon className="w-3.5 h-3.5 text-slate-500" />
                      {ticket.profiles.full_name}
                    </span>
                  )}
                </div>

                {(ticket.technician || ticket.cost > 0) && (
                  <div className="mt-4 rounded-xl bg-teal-50/70 p-3 text-xs text-teal-900 flex justify-between items-center border border-teal-100">
                    <span className="inline-flex items-center gap-1.5">
                      <WrenchIcon className="w-3.5 h-3.5 text-teal-600" />
                      Teknisi: <b>{ticket.technician || "-"}</b>
                    </span>
                    {ticket.cost > 0 && (
                      <span>
                        Biaya: <b>{rupiah(ticket.cost)}</b>
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 pt-3 flex justify-between items-center text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                  {new Date(ticket.created_at).toLocaleDateString("id-ID")}
                </span>
                <TicketCardAction ticket={ticket} />
              </div>
            </div>
          );
        })}
      </div>

      {!tickets?.length && (
        <div className="card py-16 text-center text-slate-400 flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
            <SparklesIcon className="w-6 h-6" />
          </div>
          <p className="text-base font-bold text-slate-700">
            Tidak ada tiket keluhan yang ditemukan.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Klik tombol Tambah Tiket Keluhan Baru untuk mencatat perbaikan fasilitas kos.
          </p>
        </div>
      )}
    </div>
  );
}
