import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { rupiah } from "@/lib/fine";
import {
  AlertTriangleIcon,
  FilterIcon,
  SearchIcon,
  ShieldCheckIcon,
  ZapIcon,
} from "@/components/Icons";
import {
  AddAddonButton,
  AddonRowActions,
  type AddonCatalogItem,
} from "./AddonModal";

export const dynamic = "force-dynamic";

export default async function AddonsPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string };
}) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();

  if (!user) {
    return null;
  }

  const admin = supabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "owner") {
    return (
      <div className="card p-8 border-l-4 border-l-red-500 space-y-2">
        <div className="flex items-center gap-2 text-red-700 font-bold text-lg">
          <AlertTriangleIcon className="w-5 h-5" />
          <span>Akses Khusus Pemilik Kos</span>
        </div>
        <p className="text-sm text-slate-600">
          Halaman katalog add-on fasilitas listrik hanya dapat diakses oleh akun
          dengan role pemilik (`owner`).
        </p>
      </div>
    );
  }

  let query = sb
    .from("addon_catalog")
    .select("id, name, monthly_price, is_active, created_at")
    .order("is_active", { ascending: false })
    .order("name", { ascending: true });

  if (searchParams.status === "active") {
    query = query.eq("is_active", true);
  } else if (searchParams.status === "inactive") {
    query = query.eq("is_active", false);
  }

  if (searchParams.q?.trim()) {
    query = query.ilike("name", `%${searchParams.q.trim()}%`);
  }

  const { data: addons, error } = await query;

  const isMissingTable =
    error?.code === "42P01" ||
    error?.message?.includes("addon_catalog") === true;

  const list = (addons ?? []) as AddonCatalogItem[];
  const activeCount = list.filter((a) => a.is_active).length;
  const inactiveCount = list.length - activeCount;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Katalog Add-on Fasilitas Listrik
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola daftar fasilitas tambahan berbayar dan tarif bulanannya (khusus pemilik kos)
          </p>
        </div>
        {!isMissingTable && <AddAddonButton />}
      </div>

      {/* Info Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-teal-50/80 to-emerald-50/60 p-4 border border-teal-100 text-xs text-teal-900 flex flex-wrap gap-x-5 gap-y-2 items-center">
        <span className="font-bold inline-flex items-center gap-1.5 text-teal-800">
          <ShieldCheckIcon className="w-4 h-4 text-teal-600" />
          Aturan Katalog Add-on:
        </span>
        <span className="text-teal-700">
          • Hanya pemilik kos yang dapat menambah, mengubah, atau menonaktifkan item katalog.
        </span>
        <span className="text-teal-700">
          • Item yang dinonaktifkan tidak dihapus dari riwayat agar tetap aman untuk data kontrak.
        </span>
      </div>

      {isMissingTable ? (
        <div className="card p-6 border-l-4 border-l-amber-500 bg-amber-50/60 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
            <AlertTriangleIcon className="w-5 h-5 text-amber-600" />
            <span>Tabel `addon_catalog` Belum Tersedia di Database</span>
          </div>
          <p className="text-sm text-amber-900/90 leading-relaxed">
            Jalankan file migrasi{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs border border-amber-200">
              supabase/migration_addon_catalog.sql
            </code>{" "}
            di <b>Supabase SQL Editor</b> terlebih dahulu untuk membuat tabel
            beserta 8 contoh add-on bawaan.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Total Item Katalog
              </p>
              <p className="mt-2 text-2xl font-black text-slate-900">
                {list.length} Item
              </p>
              <p className="mt-1 text-xs text-slate-400">Sesuai filter aktif</p>
            </div>
            <div className="card p-5 bg-gradient-to-br from-white to-emerald-50/40 border-emerald-100">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                Status Aktif
              </p>
              <p className="mt-2 text-2xl font-black text-emerald-600">
                {activeCount} Item
              </p>
              <p className="mt-1 text-xs text-emerald-600/70">Siap dipilih di kontrak</p>
            </div>
            <div className="card p-5 bg-gradient-to-br from-white to-slate-100/50">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Status Nonaktif
              </p>
              <p className="mt-2 text-2xl font-black text-slate-700">
                {inactiveCount} Item
              </p>
              <p className="mt-1 text-xs text-slate-400">Tidak ditampilkan di pilihan baru</p>
            </div>
          </div>

          {/* Filter Bar */}
          <form className="card p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <span className="absolute inset-y-0 left-3.5 flex items-center text-slate-400 pointer-events-none">
                <SearchIcon className="w-4 h-4" />
              </span>
              <input
                name="q"
                defaultValue={searchParams.q || ""}
                placeholder="Cari nama fasilitas (misal: AC, Kulkas)..."
                className="input pl-10"
              />
            </div>
            <select
              name="status"
              defaultValue={searchParams.status || ""}
              className="input w-48 font-medium"
            >
              <option value="">Semua Status</option>
              <option value="active">Aktif Saja</option>
              <option value="inactive">Nonaktif Saja</option>
            </select>
            <button className="btn px-4 inline-flex items-center gap-2">
              <FilterIcon className="w-3.5 h-3.5" />
              Filter
            </button>
          </form>

          {/* Catalog Table */}
          <div className="card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    {[
                      "Nama Fasilitas Add-on",
                      "Tarif Tambahan / Bulan",
                      "Status",
                      "Dibuat",
                      "Tindakan",
                    ].map((h) => (
                      <th key={h} className="p-4">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map((addon) => (
                    <tr
                      key={addon.id}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                            <ZapIcon className="w-4 h-4" />
                          </span>
                          <span className="font-bold text-slate-900">
                            {addon.name}
                          </span>
                        </div>
                      </td>
                      <td className="p-4 font-extrabold text-emerald-600 tabular-nums">
                        {rupiah(Number(addon.monthly_price))}
                        <span className="text-xs font-normal text-slate-400">
                          {" "}
                          /bulan
                        </span>
                      </td>
                      <td className="p-4">
                        <span
                          className={`badge ring-1 ${
                            addon.is_active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                              : "bg-slate-100 text-slate-500 ring-slate-400/20"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              addon.is_active ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          ></span>
                          {addon.is_active ? "AKTIF" : "NONAKTIF"}
                        </span>
                      </td>
                      <td className="p-4 text-xs text-slate-500">
                        {new Date(addon.created_at).toLocaleDateString("id-ID")}
                      </td>
                      <td className="p-4">
                        <AddonRowActions addon={addon} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {list.length === 0 && (
              <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                  <ZapIcon className="w-6 h-6" />
                </div>
                <p className="text-base font-bold text-slate-700">
                  Belum ada item katalog add-on yang sesuai.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Klik tombol &quot;+ Tambah Add-on&quot; atau ubah filter pencarian.
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
