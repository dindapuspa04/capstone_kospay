import { supabaseServer } from "@/lib/supabase/server";
import { rupiah } from "@/lib/fine";
import { AddContractButton, TerminateContractButton } from "./ContractModal";
import { ShieldCheckIcon, UsersIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Contracts() {
  const sb = supabaseServer();

  const [{ data: contracts }, { data: availableRooms }, { data: tenants }] =
    await Promise.all([
      sb
        .from("contracts")
        .select(
          "*,rooms(id,code,wing,floor),profiles(full_name,telegram_username,phone)"
        )
        .order("start_date", { ascending: false }),
      sb
        .from("rooms")
        .select("id,code,price,wing,floor")
        .eq("status", "kosong")
        .order("code"),
      sb
        .from("profiles")
        .select("id,full_name,phone,telegram_username")
        .eq("role", "tenant")
        .order("full_name"),
    ]);

  const activeCount = contracts?.filter((c) => c.active).length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Manajemen Kontrak Sewa
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Total {contracts?.length ?? 0} kontrak terdata ({activeCount} sewa aktif)
          </p>
        </div>
        <AddContractButton
          rooms={availableRooms ?? []}
          tenants={tenants ?? []}
        />
      </div>

      {/* Rules Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-teal-50/80 to-emerald-50/60 p-4 border border-teal-100 text-xs text-teal-900 flex flex-wrap gap-x-5 gap-y-2 items-center">
        <span className="font-bold inline-flex items-center gap-1.5 text-teal-800">
          <ShieldCheckIcon className="w-4 h-4 text-teal-600" />
          Proteksi Kontrak:
        </span>
        <span className="text-teal-700">• Overlap Protection aktif (pencegahan bentrok kamar & tanggal sewa).</span>
        <span className="text-teal-700">• Batas tanggal jatuh tempo maks tgl 28.</span>
        <span className="text-teal-700">• Penagihan otomatis terintegrasi ke modul Invoice bulanan.</span>
      </div>

      {/* Contracts Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                {[
                  "No. Kontrak",
                  "Penyewa",
                  "Unit Kamar",
                  "Periode Sewa",
                  "Siklus & Biaya",
                  "Status",
                  "Tindakan",
                ].map((h) => (
                  <th key={h} className="p-4">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contracts?.map((c: any) => (
                <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="p-4 font-mono text-xs font-bold text-emerald-600">
                    {c.contract_no}
                  </td>
                  <td className="p-4">
                    <div className="font-bold text-slate-800 text-sm">
                      {c.profiles?.full_name ?? "Penghuni"}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {c.profiles?.phone ? `WA: ${c.profiles.phone}` : "No WA -"}
                      {c.profiles?.telegram_username
                        ? ` • @${c.profiles.telegram_username}`
                        : ""}
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="font-extrabold text-slate-900">
                      Kamar {c.rooms?.code}
                    </span>
                    <div className="text-xs text-slate-400">
                      Lorong {c.rooms?.wing} • Lt {c.rooms?.floor}
                    </div>
                  </td>
                  <td className="p-4 text-xs">
                    <div className="font-medium text-slate-700">Mulai: {c.start_date}</div>
                    <div className="text-slate-400">
                      Sampai: {c.end_date ?? "Terbuka (Bulanan)"}
                    </div>
                  </td>
                  <td className="p-4 text-xs">
                    <div className="font-bold text-slate-800">
                      Tiap tgl <span className="text-emerald-600">{c.due_day}</span>
                    </div>
                    <div className="font-semibold text-slate-500">
                      {rupiah(c.monthly_rent)}/bln
                    </div>
                  </td>
                  <td className="p-4">
                    <span
                      className={`badge ring-1 ${c.active
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                        : "bg-slate-100 text-slate-500 ring-slate-400/20"
                        }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${c.active ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                      ></span>
                      {c.active ? "AKTIF" : "SELESAI"}
                    </span>
                  </td>
                  <td className="p-4">
                    {c.active && (
                      <TerminateContractButton
                        contractId={c.id}
                        roomId={c.room_id}
                        contractNo={c.contract_no}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!contracts?.length && (
          <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
              <UsersIcon className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-slate-700">Belum ada kontrak sewa aktif.</p>
            <p className="text-xs text-slate-400 mt-1">Klik tombol "+ Buat Kontrak Sewa Baru" untuk mendaftarkan penghuni pertama.</p>
          </div>
        )}
      </div>
    </div>
  );
}
