import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rupiah } from "@/lib/fine";
import {
  AddContractButton,
  ExtendContractButton,
  ManageContractAddonsButton,
  ResendInvitationButton,
  TerminateContractButton,
  type AddonCatalogOption,
  type ContractAddonRow,
} from "./ContractModal";
import { ShieldCheckIcon, UsersIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";

interface InvitationSummary {
  id: string;
  contract_id: string;
  email: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export default async function Contracts() {
  const sb = supabaseServer();
  const admin = supabaseAdmin();

  const [
    { data: contracts },
    { data: availableRooms },
    { data: tenants },
    { data: invitations },
    authUsersRes,
    addonsRes,
    contractAddonsRes,
  ] = await Promise.all([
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
    admin
      .from("tenant_invitations")
      .select("id,contract_id,email,expires_at,used_at,created_at")
      .order("created_at", { ascending: false }),
    admin.auth.admin.listUsers().catch(() => ({ data: { users: [] } })),
    sb
      .from("addon_catalog")
      .select("id,name,monthly_price")
      .eq("is_active", true)
      .order("name")
      .then((res) => (res.error ? [] : res.data ?? [])),
    admin
      .from("contract_addons")
      .select(
        "id,contract_id,addon_id,price_snapshot,active_from,active_to,addon_catalog(name)"
      )
      .order("active_from", { ascending: false })
      .then((res) => (res.error ? [] : res.data ?? [])),
  ]);

  const activeAddons = addonsRes as AddonCatalogOption[];

  const addonsByContract = new Map<string, ContractAddonRow[]>();
  for (const row of contractAddonsRes as any[]) {
    const mapped: ContractAddonRow = {
      id: row.id,
      contract_id: row.contract_id,
      addon_id: row.addon_id,
      addon_name: row.addon_catalog?.name ?? "Add-on",
      price_snapshot: Number(row.price_snapshot),
      active_from: row.active_from,
      active_to: row.active_to ?? null,
    };
    const list = addonsByContract.get(mapped.contract_id) ?? [];
    list.push(mapped);
    addonsByContract.set(mapped.contract_id, list);
  }

  const activeCount = contracts?.filter((c) => c.active).length ?? 0;

  const authUserIds = new Set(
    (authUsersRes?.data?.users ?? []).map((u: { id: string }) => u.id)
  );

  const invitationsByContract = new Map<string, InvitationSummary[]>();
  for (const invitation of (invitations ?? []) as InvitationSummary[]) {
    const list = invitationsByContract.get(invitation.contract_id) ?? [];
    list.push(invitation);
    invitationsByContract.set(invitation.contract_id, list);
  }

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
          addons={activeAddons}
        />
      </div>

      <div className="rounded-2xl bg-gradient-to-r from-teal-50/80 to-emerald-50/60 p-4 border border-teal-100 text-xs text-teal-900 flex flex-wrap gap-x-5 gap-y-2 items-center">
        <span className="font-bold inline-flex items-center gap-1.5 text-teal-800">
          <ShieldCheckIcon className="w-4 h-4 text-teal-600" />
          Proteksi Kontrak:
        </span>
        <span className="text-teal-700">• Overlap Protection aktif (pencegahan bentrok kamar & tanggal sewa).</span>
        <span className="text-teal-700">• Jatuh tempo otomatis dari tanggal masuk (maks tgl 28) & tagihan pertama H+5.</span>
        <span className="text-teal-700">• Undangan aktivasi portal penghuni dikirim otomatis via email.</span>
      </div>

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
                  "Status & Aktivasi",
                  "Tindakan",
                ].map((heading) => (
                  <th key={heading} className="p-4">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contracts?.map((contract: any) => {
                const contractInvites = invitationsByContract.get(contract.id) ?? [];
                const latestInvite = contractInvites[0] ?? null;
                const isActivated =
                  contractInvites.some((invitation) => invitation.used_at !== null) ||
                  authUserIds.has(contract.tenant_id);
                const canResend =
                  contract.active && !isActivated && Boolean(latestInvite?.email);

                const contractAddons = addonsByContract.get(contract.id) ?? [];
                const activeContractAddons = contractAddons.filter(
                  (addon) => addon.active_to === null
                );

                return (
                  <tr key={contract.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="p-4 font-mono text-xs font-bold text-emerald-600">
                      {contract.contract_no}
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-slate-800 text-sm">
                        {contract.profiles?.full_name ?? "Penghuni"}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {contract.profiles?.phone ? `WA: ${contract.profiles.phone}` : "No WA -"}
                        {contract.profiles?.telegram_username
                          ? ` • @${contract.profiles.telegram_username}`
                          : ""}
                      </div>
                      {latestInvite?.email && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          {latestInvite.email}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <span className="font-extrabold text-slate-900">
                        Kamar {contract.rooms?.code}
                      </span>
                      <div className="text-xs text-slate-400">
                        Lorong {contract.rooms?.wing} • Lt {contract.rooms?.floor}
                      </div>
                    </td>
                    <td className="p-4 text-xs">
                      <div className="font-medium text-slate-700">Mulai: {contract.start_date}</div>
                      <div className="text-slate-400">
                        Sampai: {contract.end_date ?? "Terbuka (Bulanan)"}
                      </div>
                    </td>
                    <td className="p-4 text-xs">
                      <div className="font-bold text-slate-800">
                        Tiap tgl <span className="text-emerald-600">{contract.due_day}</span>
                      </div>
                      <div className="font-semibold text-slate-500">
                        {rupiah(contract.monthly_rent)}/bln
                      </div>
                      {activeContractAddons.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {activeContractAddons.map((addon) => (
                            <span
                              key={addon.id}
                              className="inline-flex items-center rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-600/20"
                            >
                              + {addon.addon_name} ({rupiah(addon.price_snapshot)})
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col items-start gap-1.5">
                        <span
                          className={`badge ring-1 ${
                            contract.active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                              : "bg-slate-100 text-slate-500 ring-slate-400/20"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              contract.active ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          ></span>
                          {contract.active ? "AKTIF" : "SELESAI"}
                        </span>

                        {contract.active && (
                          <span
                            className={`badge ring-1 ${
                              isActivated
                                ? "bg-teal-50 text-teal-700 ring-teal-600/20"
                                : "bg-amber-50 text-amber-800 ring-amber-600/20"
                            }`}
                          >
                            {isActivated ? "Akun Aktif" : "Belum Aktivasi"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      {contract.active && (
                        <div className="flex flex-wrap items-center gap-2">
                          <ManageContractAddonsButton
                            contractId={contract.id}
                            contractNo={contract.contract_no}
                            roomCode={contract.rooms?.code ?? "-"}
                            startDate={contract.start_date}
                            endDate={contract.end_date ?? null}
                            catalogAddons={activeAddons}
                            contractAddons={contractAddons}
                          />
                          <ExtendContractButton
                            contractId={contract.id}
                            contractNo={contract.contract_no}
                            roomCode={contract.rooms?.code ?? "-"}
                            startDate={contract.start_date}
                            currentEndDate={contract.end_date ?? null}
                          />
                          {canResend && (
                            <ResendInvitationButton contractId={contract.id} />
                          )}
                          <TerminateContractButton
                            contractId={contract.id}
                            contractNo={contract.contract_no}
                            roomCode={contract.rooms?.code ?? "-"}
                            startDate={contract.start_date}
                            currentEndDate={contract.end_date ?? null}
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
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
