import { supabaseServer } from "@/lib/supabase/server";
import { rupiah } from "@/lib/fine";
import {
  GenerateInvoicesButton,
  AddInvoiceButton,
  MarkPaidButton,
} from "./InvoiceModal";
import { ReceiptIcon, CalendarIcon, AlertTriangleIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";

const color: Record<string, { badge: string; dot: string }> = {
  lunas: {
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  menunggu_verifikasi: {
    badge: "bg-sky-50 text-sky-700 ring-sky-600/20",
    dot: "bg-sky-500",
  },
  belum_bayar: {
    badge: "bg-amber-50 text-amber-700 ring-amber-600/20",
    dot: "bg-amber-500",
  },
};

export default async function Invoices({
  searchParams,
}: {
  searchParams: { p?: string };
}) {
  const sb = supabaseServer();
  const period = searchParams.p ?? new Date().toISOString().slice(0, 7);

  const [{ data: invoices }, { data: activeContracts }] = await Promise.all([
    sb
      .from("invoices")
      .select(
        "id,invoice_no,period,due_date,rent,fine,status,contracts(rooms(code),profiles(full_name))"
      )
      .eq("period", period)
      .order("invoice_no"),
    sb
      .from("contracts")
      .select(
        "id,contract_no,monthly_rent,due_day,rooms(code),profiles(full_name)"
      )
      .eq("active", true),
  ]);

  const totalRent =
    invoices?.reduce(
      (acc, i) => acc + Number(i.rent) + Number(i.fine),
      0
    ) ?? 0;
  const totalLunas =
    invoices
      ?.filter((i) => i.status === "lunas")
      .reduce((acc, i) => acc + Number(i.rent) + Number(i.fine), 0) ?? 0;
  const totalBelum =
    invoices
      ?.filter((i) => i.status !== "lunas")
      .reduce((acc, i) => acc + Number(i.rent) + Number(i.fine), 0) ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Tagihan & Invoice Sewa
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Periode bulan {period} • Total {invoices?.length ?? 0} invoice terdaftar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <GenerateInvoicesButton period={period} />
          <AddInvoiceButton
            contracts={(activeContracts as any) ?? []}
            currentPeriod={period}
          />
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Total Tagihan Periode Ini
          </p>
          <p className="mt-2 text-2xl font-black text-slate-900 tracking-tight">
            {rupiah(totalRent)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Dari {invoices?.length ?? 0} invoice sewa</p>
        </div>

        <div className="card p-5 bg-gradient-to-br from-white to-emerald-50/40 border-emerald-100">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Pemasukan Lunas
          </p>
          <p className="mt-2 text-2xl font-black text-emerald-600 tracking-tight">
            {rupiah(totalLunas)}
          </p>
          <p className="mt-1 text-xs text-emerald-600/70">Pembayaran terverifikasi</p>
        </div>

        <div className="card p-5 bg-gradient-to-br from-white to-amber-50/40 border-amber-100">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-600">
            Sisa Belum Dibayar
          </p>
          <p className="mt-2 text-2xl font-black text-amber-600 tracking-tight">
            {rupiah(totalBelum)}
          </p>
          <p className="mt-1 text-xs text-amber-600/70">Perlu pengingat tagihan</p>
        </div>
      </div>

      {/* Filter Periode Bulan */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <CalendarIcon className="w-4 h-4 text-emerald-600" />
          <span>Pilih Periode Tagihan:</span>
        </div>
        <form>
          <input
            type="month"
            name="p"
            defaultValue={period}
            className="input w-auto font-bold text-slate-800"
          />
        </form>
      </div>

      {/* Invoices Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                {[
                  "No. Invoice",
                  "Kamar & Penghuni",
                  "Jatuh Tempo",
                  "Sewa Pokok",
                  "Denda",
                  "Total Tagihan",
                  "Status",
                  "Aksi",
                ].map((h) => (
                  <th key={h} className="p-4">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices?.map((i: any) => {
                const conf = color[i.status] || color.belum_bayar;
                return (
                  <tr key={i.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="p-4 font-mono text-xs font-bold text-emerald-600">
                      {i.invoice_no}
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-slate-800 text-sm">
                        {i.contracts?.profiles?.full_name ?? "Penghuni"}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Kamar {i.contracts?.rooms?.code ?? "-"}
                      </div>
                    </td>
                    <td className="p-4 text-xs font-medium text-slate-600">
                      {i.due_date}
                    </td>
                    <td className="p-4 font-medium text-slate-700">
                      {rupiah(i.rent)}
                    </td>
                    <td
                      className={`p-4 font-bold ${
                        i.fine > 0 ? "text-red-600" : "text-slate-400"
                      }`}
                    >
                      {rupiah(i.fine)}
                    </td>
                    <td className="p-4 font-black text-slate-900 text-base">
                      {rupiah(Number(i.rent) + Number(i.fine))}
                    </td>
                    <td className="p-4">
                      <span className={`badge ring-1 ${conf.badge}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${conf.dot}`}></span>
                        {i.status.replace("_", " ").toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4">
                      {i.status !== "lunas" && (
                        <MarkPaidButton invoiceId={i.id} invoiceNo={i.invoice_no} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!invoices?.length && (
          <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
              <ReceiptIcon className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-slate-700">
              Belum ada tagihan untuk periode {period}.
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              Klik tombol Generate Tagihan Bulan Ini untuk membuat invoice otomatis bagi seluruh kontrak sewa aktif.
            </p>
          </div>
        )}
      </div>

      {/* Explanation Banner */}
      <div className="rounded-2xl bg-amber-50/60 p-4 border border-amber-200/70 text-xs text-amber-900 space-y-1.5">
        <p className="font-bold text-amber-950 flex items-center gap-1.5">
          <AlertTriangleIcon className="w-4 h-4 text-amber-600" />
          Aturan Denda Otomatis:
        </p>
        <p className="text-amber-800">• Jatuh tempo disesuaikan dengan kesepakatan kontrak sewa penghuni.</p>
        <p className="text-amber-800">• Masa tenggang (Grace period): 7 hari setelah jatuh tempo (Denda Rp0).</p>
        <p className="text-amber-800">• Mulai hari ke-8: Denda Rp10.000/hari berjalan, batas akumulasi maksimal Rp150.000.</p>
      </div>
    </div>
  );
}
