import { supabaseServer } from "@/lib/supabase/server";
import { rupiah } from "@/lib/fine";
import { AddRoomButton, RoomCardActions } from "./RoomModal";
import { SearchIcon, FilterIcon, BuildingIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Rooms({
  searchParams,
}: {
  searchParams: { q?: string; s?: string };
}) {
  let q = supabaseServer()
    .from("rooms")
    .select("*,contracts(active,profiles(full_name))")
    .order("code");

  if (searchParams.s) q = q.eq("status", searchParams.s);
  if (searchParams.q) q = q.ilike("code", `%${searchParams.q}%`);

  const { data: rooms } = await q;

  const total = rooms?.length ?? 0;
  const terisi = rooms?.filter((r) => r.status === "terisi").length ?? 0;
  const kosong = rooms?.filter((r) => r.status === "kosong").length ?? 0;

  return (
    <div className="space-y-6">
      {/* Header Page */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Manajemen Kamar Kos
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Total {total} unit kamar terdaftar • {terisi} kamar terisi • {kosong} siap huni
          </p>
        </div>
        <AddRoomButton />
      </div>

      {/* Filter Bar */}
      <form className="card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <span className="absolute inset-y-0 left-3.5 flex items-center text-slate-400 pointer-events-none">
            <SearchIcon className="w-4 h-4" />
          </span>
          <input
            name="q"
            defaultValue={searchParams.q}
            placeholder="Cari nomor / kode kamar (misal: A01)..."
            className="input pl-10"
          />
        </div>
        <select
          name="s"
          defaultValue={searchParams.s}
          className="input w-52 font-medium"
        >
          <option value="">Semua Status Kamar</option>
          <option value="kosong">Kosong (Siap Huni)</option>
          <option value="terisi">Terisi (Ada Kontrak)</option>
          <option value="pemeliharaan">Pemeliharaan (Renovasi)</option>
        </select>
        <button className="btn px-4 inline-flex items-center gap-2">
          <FilterIcon className="w-3.5 h-3.5" />
          Terapkan Filter
        </button>
      </form>

      {/* Grid Kamar Cards */}
      <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {rooms?.map((r: any) => {
          const activeContract = r.contracts?.find((c: any) => c.active);
          const tenantName = activeContract?.profiles?.full_name;
          const isFilled = r.status === "terisi";
          const isMaintenance = r.status === "pemeliharaan";

          return (
            <div
              key={r.id}
              className="card flex flex-col justify-between hover:-translate-y-1 transition-all duration-200"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Lt {r.floor} • Lorong {r.wing}
                  </span>
                  <span
                    className={`badge ring-1 ${
                      isFilled
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                        : isMaintenance
                        ? "bg-amber-50 text-amber-700 ring-amber-600/20"
                        : "bg-slate-100 text-slate-600 ring-slate-400/20"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isFilled
                          ? "bg-emerald-500"
                          : isMaintenance
                          ? "bg-amber-500"
                          : "bg-slate-400"
                      }`}
                    ></span>
                    {r.status.toUpperCase()}
                  </span>
                </div>

                <div className="mt-3">
                  <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                    Kamar {r.code}
                  </h3>
                  <p className="mt-1 text-base font-extrabold text-emerald-600">
                    {rupiah(r.price)}
                    <span className="text-xs font-normal text-slate-400"> /bulan</span>
                  </p>
                </div>

                {/* Tenant Info Box */}
                <div
                  className={`mt-4 rounded-xl p-3 text-xs border ${
                    isFilled
                      ? "bg-emerald-50/60 border-emerald-100 text-emerald-900"
                      : "bg-slate-50 border-slate-100 text-slate-500"
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    STATUS PENGHUNI
                  </p>
                  <p className="mt-0.5 font-bold text-sm truncate">
                    {tenantName ?? "Unit Kosong (Siap Disewa)"}
                  </p>
                </div>

                {/* Facilities Badges */}
                {r.facilities && r.facilities.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {r.facilities.map((f: string) => (
                      <span
                        key={f}
                        className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <RoomCardActions room={r} />
            </div>
          );
        })}
      </div>

      {!rooms?.length && (
        <div className="card text-center text-slate-400 py-16 flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
            <BuildingIcon className="w-6 h-6" />
          </div>
          <p className="text-base font-bold text-slate-700">Tidak ada kamar yang sesuai</p>
          <p className="text-xs text-slate-400 mt-1">Coba ubah kata kunci pencarian atau reset filter.</p>
        </div>
      )}
    </div>
  );
}
