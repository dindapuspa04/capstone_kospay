import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { calcFine, rupiah } from "@/lib/fine";
import { PaymentVerificationActions } from "./PaymentVerificationActions";
import {
  ExternalLinkIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
} from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Payments() {
  const supabase = supabaseServer();
  const { data } = await supabase
    .from("payments")
    .select(
      "id,amount,transfer_at,proof_url,invoices(invoice_no,rent,items_snapshot,due_date,contracts(rooms(code,wing,floor),profiles(full_name,telegram_chat_id,phone)))"
    )
    .eq("status", "menunggu")
    .order("transfer_at");

  const admin = supabaseAdmin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Verifikasi Pembayaran Sewa
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Tinjau bukti transfer yang diunggah penghuni dan lakukan persetujuan pelunasan
        </p>
      </div>

      <div className="grid gap-6">
        {data?.map(async (payment: any) => {
          const invoice = payment.invoices;
          const tenantProfile = invoice?.contracts?.profiles;
          const room = invoice?.contracts?.rooms;

          const fineAmount = invoice
            ? calcFine(new Date(invoice.due_date), new Date(payment.transfer_at))
            : 0;
          const expectedAmount = Number(invoice?.rent ?? 0) + fineAmount;
          const amountMatches = expectedAmount === Number(payment.amount);

          const { data: signedProof } = payment.proof_url
            ? await admin.storage.from("receipts").createSignedUrl(payment.proof_url, 300)
            : { data: null };

          return (
            <div
              key={payment.id}
              className="card p-6 grid gap-6 md:grid-cols-2 items-start border-l-4 border-l-emerald-500 shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-black text-white">
                    Kamar {room?.code}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    {invoice?.invoice_no}
                  </span>
                </div>

                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                    {tenantProfile?.full_name ?? "Penghuni"}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {tenantProfile?.phone ? `WA: ${tenantProfile.phone}` : "No HP -"} • Lantai {room?.floor} (Lorong {room?.wing})
                  </p>
                </div>

                {signedProof?.signedUrl ? (
                  <div className="mt-2">
                    <a
                      href={signedProof.signedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 transition-all border border-slate-200"
                    >
                      <ExternalLinkIcon className="w-3.5 h-3.5 text-slate-500" />
                      Buka Bukti Transfer di Tab Baru
                    </a>
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-400 italic border border-slate-100">
                    Bukti transfer diinput manual atau tidak ada file gambar.
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-slate-50/80 p-5 border border-slate-200/70 space-y-3 text-sm">
                <div className="space-y-1.5">
                  {Array.isArray(invoice.items_snapshot) && invoice.items_snapshot.length > 0 ? (
                    invoice.items_snapshot.map((item: { name: string; amount: number }, index: number) => (
                      <div key={`${item.name}-${index}`} className="flex justify-between text-slate-600">
                        <span>{item.name}</span>
                        <span className="font-semibold text-slate-800">{rupiah(Number(item.amount))}</span>
                      </div>
                    ))
                  ) : (
                    <div className="flex justify-between text-slate-600">
                      <span>Sewa Pokok</span>
                      <span className="font-semibold text-slate-800">{rupiah(invoice.rent)}</span>
                    </div>
                  )}
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Jatuh Tempo</span>
                  <span className="font-medium text-slate-800">{invoice.due_date}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Denda Keterlambatan</span>
                  <span className={`font-semibold ${fineAmount > 0 ? "text-red-600" : "text-slate-400"}`}>
                    {rupiah(fineAmount)}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between items-center">
                  <span className="font-bold text-slate-800">Total Wajib / Ditransfer</span>
                  <div className="text-right">
                    <span className="font-black text-lg text-emerald-600">
                      {rupiah(payment.amount)}
                    </span>
                    <span className="block text-[10px] text-slate-400">
                      Wajib: {rupiah(expectedAmount)}
                    </span>
                  </div>
                </div>

                <div className="pt-1">
                  <span
                    className={`badge ring-1 w-full justify-center py-1.5 font-bold inline-flex items-center gap-1.5 ${amountMatches
                        ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20"
                        : "bg-red-50 text-red-800 ring-red-600/20"
                      }`}
                  >
                    {amountMatches ? (
                      <>
                        <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
                        NOMINAL COCOK (SIAP LUNAS)
                      </>
                    ) : (
                      <>
                        <AlertTriangleIcon className="w-4 h-4 text-red-600" />
                        NOMINAL TRANSFER TIDAK SESUAI
                      </>
                    )}
                  </span>
                </div>

                <PaymentVerificationActions
                  paymentId={payment.id}
                  invoiceNo={invoice?.invoice_no ?? "-"}
                  tenantName={tenantProfile?.full_name ?? "Penghuni"}
                  canApprove={amountMatches}
                />
              </div>
            </div>
          );
        })}

        {!data?.length && (
          <div className="card py-20 text-center text-slate-400 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
              <CheckCircleIcon className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-slate-700">Semua Pembayaran Bersih</p>
            <p className="text-xs text-slate-400 mt-1">
              Tidak ada bukti transfer yang menunggu verifikasi saat ini.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
