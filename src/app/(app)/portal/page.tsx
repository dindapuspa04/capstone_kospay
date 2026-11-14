import { supabaseServer } from "@/lib/supabase/server";
import { rupiah } from "@/lib/fine";
import { submitProof } from "./actions";
import { ReceiptIcon, CheckCircleIcon, SendIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Portal() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();

  const { data: invs } = await sb
    .from("invoices")
    .select("id,invoice_no,period,due_date,rent,fine,status,contracts!inner(tenant_id,rooms(code,wing,floor))")
    .eq("contracts.tenant_id", user!.id)
    .order("period", { ascending: false })
    .limit(6);

  const cur = invs?.find((i) => i.status === "belum_bayar");

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Portal Mandiri Penghuni Kos
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Cek tagihan sewa bulanan dan unggah bukti transfer pembayaran Anda
        </p>
      </div>

      {/* Tagihan Aktif Form */}
      {cur ? (
        <form action={submitProof} className="card p-6 space-y-4 border-l-4 border-l-amber-500 shadow-md">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-600/20 font-bold uppercase">
                Tagihan Belum Bayar
              </span>
              <p className="mt-1 text-xs text-slate-400 font-mono">{cur.invoice_no}</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400">Jatuh Tempo:</span>
              <p className="font-bold text-xs text-slate-800">{cur.due_date}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Yang Harus Ditransfer</p>
            <p className="mt-1 text-3xl font-black text-emerald-600">
              {rupiah(Number(cur.rent) + Number(cur.fine))}
            </p>
            {Number(cur.fine) > 0 && (
              <p className="mt-1 text-xs text-red-600 font-semibold">
                Termasuk denda keterlambatan: {rupiah(cur.fine)}
              </p>
            )}
          </div>

          <input type="hidden" name="invoice_id" value={cur.id} />
          <input
            type="hidden"
            name="amount"
            value={Number(cur.rent) + Number(cur.fine)}
          />

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tanggal Aktual Transfer *
            </label>
            <input
              type="date"
              name="transfer_date"
              defaultValue={new Date().toISOString().slice(0, 10)}
              required
              className="input mt-1.5 font-medium"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Unggah Foto / Screenshot Bukti Transfer *
            </label>
            <input
              type="file"
              name="proof"
              accept="image/jpeg,image/png"
              required
              className="input mt-1.5 text-xs file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
            />
            <p className="mt-1 text-[11px] text-slate-400">Format JPG / PNG, ukuran maksimal 5 MB.</p>
          </div>

          <button className="btn w-full py-3 shadow-md inline-flex items-center justify-center gap-2">
            <SendIcon className="w-4 h-4" />
            Kirim Bukti Transfer Untuk Diverifikasi
          </button>
        </form>
      ) : (
        <div className="card p-8 text-center text-slate-500 flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <CheckCircleIcon className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-800">Tidak Ada Tagihan Tertunggak</h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xs">Seluruh sewa Anda pada periode ini sudah berstatus lunas atau sedang diverifikasi.</p>
        </div>
      )}

      {/* Riwayat Pembayaran */}
      <div className="card p-6">
        <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-3 mb-3">
          Riwayat Tagihan & Pembayaran
        </h2>
        <div className="divide-y divide-slate-100 text-xs">
          {invs?.map((i: any) => (
            <div key={i.id} className="py-3 flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-800 text-sm">{i.period}</span>
                <p className="text-slate-400 text-[11px] font-mono">{i.invoice_no}</p>
              </div>
              <div className="text-right">
                <span className="font-bold text-slate-900 block">
                  {rupiah(Number(i.rent) + Number(i.fine))}
                </span>
                <span
                  className={`badge uppercase text-[10px] mt-0.5 ${i.status === "lunas"
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                      : i.status === "menunggu_verifikasi"
                        ? "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20"
                        : "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20"
                    }`}
                >
                  {i.status.replace("_", " ")}
                </span>
              </div>
            </div>
          ))}

          {!invs?.length && (
            <div className="py-8 text-center text-slate-400">
              Belum ada riwayat sewa tercatat.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
