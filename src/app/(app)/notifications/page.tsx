import { supabaseServer } from "@/lib/supabase/server";
import { NotificationForm } from "./NotificationForm";

export const dynamic = "force-dynamic";

const rules = [
  ["08:00 WIB", "Tagihan baru otomatis diterbitkan dan dikirimkan ke penghuni"],
  ["H-3 09:00", "Pengingat awal jatuh tempo sewa kos"],
  ["Hari H 10:00", "Pemberitahuan resmi tanggal jatuh tempo pembayaran"],
  ["H+3 – H+6", "Pemberitahuan sisa masa tenggang (Grace Period 7 hari)"],
  ["Hari ke-8", "Kalkulasi denda otomatis Rp10.000/hari & penerbitan SP-1"],
  ["Instan", "Notifikasi otomatis saat bukti pembayaran disetujui"],
];

export default async function Notifications() {
  const sb = supabaseServer();

  const [{ data: logs }, { data: unpaidInvoices }] = await Promise.all([
    sb
      .from("notification_logs")
      .select("*,profiles(full_name)")
      .order("sent_at", { ascending: false })
      .limit(20),
    sb
      .from("invoices")
      .select(
        "id,invoice_no,period,due_date,rent,fine,contracts(rooms(code),profiles(id,full_name,telegram_chat_id,phone))"
      )
      .eq("status", "belum_bayar")
      .order("due_date"),
  ]);

  const hasTelegramToken = !!process.env.TELEGRAM_BOT_TOKEN;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Pusat Notifikasi & Bot Telegram
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Kirim pengingat sewa kos otomatis, integrasi bot Telegram, dan rekap log pesan
        </p>
      </div>

      {/* Bot Telegram Status Card */}
      <div className="card p-6 border-l-4 border-l-emerald-500 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-slate-900 tracking-tight">
              Status Bot Telegram
            </h3>
            <span
              className={`badge ring-1 ${hasTelegramToken
                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                : "bg-amber-50 text-amber-700 ring-amber-600/20"
                }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${hasTelegramToken ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                  }`}
              ></span>
              {hasTelegramToken ? "BOT AKTIF TERHUBUNG" : "BELUM AKTIF"}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 max-w-2xl leading-relaxed">
            {hasTelegramToken
              ? "Bot Telegram aktif. Notifikasi tagihan baru, jatuh tempo, dan konfirmasi lunas otomatis terkirim langsung ke akun Telegram penghuni."
              : "Untuk mengaktifkan pengiriman Telegram langsung, tambahkan TELEGRAM_BOT_TOKEN di file .env.local Anda. Tanpa bot token, seluruh notifikasi tetap tersimpan aman di log sistem."}
          </p>
        </div>
      </div>

      {/* Form Kirim Pengingat */}
      <NotificationForm unpaidInvoices={(unpaidInvoices as any) ?? []} />

      {/* Grid: Aturan Otomatis & Log Riwayat */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Aturan Jadwal Otomatis */}
        <div className="card p-6">
          <div className="mb-4 border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Jadwal & Aturan Pengingat Otomatis
            </h2>
            <p className="text-xs text-slate-400">Siklus pengingat denda dan pelunasan</p>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {rules.map(([t, d]) => (
              <div key={t} className="flex items-center py-3">
                <span className="w-28 font-mono font-bold text-emerald-600">
                  {t}
                </span>
                <span className="text-slate-600 font-medium">{d}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Log Riwayat Pengiriman */}
        <div className="card p-6">
          <div className="mb-4 border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Riwayat Log Pesan Terakhir
            </h2>
            <p className="text-xs text-slate-400">Aktivitas pengiriman notifikasi sistem</p>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {logs?.map((l: any) => (
              <div key={l.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    {l.profiles?.full_name ?? "Sistem"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="badge bg-slate-100 text-slate-600 uppercase text-[10px]">
                      {l.channel}
                    </span>
                    <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 uppercase text-[10px]">
                      {l.status}
                    </span>
                  </div>
                </div>
                {l.payload?.message && (
                  <p className="text-slate-500 line-clamp-1 italic text-[11px]">
                    "{l.payload.message}"
                  </p>
                )}
                <span className="text-[10px] text-slate-400 block">
                  {new Date(l.sent_at).toLocaleString("id-ID")}
                </span>
              </div>
            ))}

            {!logs?.length && (
              <div className="py-12 text-center text-slate-400">
                <span className="text-3xl block mb-2"></span>
                Belum ada log notifikasi yang tercatat.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
