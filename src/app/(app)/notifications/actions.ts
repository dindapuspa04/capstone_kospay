"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { notifyTenant } from "@/lib/telegram";

export async function sendManualReminder(formData: FormData) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error("Sesi login berakhir. Silakan masuk kembali.");

  const admin = supabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "owner") {
    throw new Error("Hanya pemilik kos yang dapat mengirim pengingat tagihan.");
  }

  const invoiceId = String(formData.get("invoice_id") || "").trim();
  const customMessage = String(formData.get("message") || "").trim();

  // Get invoice details with tenant info
  const { data: inv, error } = await admin
    .from("invoices")
    .select("invoice_no,rent,fine,due_date,period,contracts(rooms(code),profiles(id,full_name,telegram_chat_id,phone))")
    .eq("id", invoiceId)
    .single();

  if (error || !inv) {
    throw new Error("Invoice tidak ditemukan.");
  }

  const tenant: any = (inv.contracts as any)?.profiles;
  const roomCode = (inv.contracts as any)?.rooms?.code;
  const total = Number(inv.rent) + Number(inv.fine);

  const messageText =
    customMessage ||
    `Halo ${tenant?.full_name || "Penghuni"}, tagihan sewa Kamar ${roomCode} periode ${inv.period} sebesar Rp ${total.toLocaleString(
      "id-ID"
    )} jatuh tempo pada ${inv.due_date}. Mohon segera lakukan pembayaran dan konfirmasi melalui KosPay.`;

  const sent = tenant?.telegram_chat_id
    ? await notifyTenant(Number(tenant.telegram_chat_id), messageText)
    : false;

  const { error: logError } = await admin.from("notification_logs").insert({
    tenant_id: tenant?.id || null,
    kind: "Pengingat Tagihan",
    channel: tenant?.telegram_chat_id ? "telegram" : "sistem",
    status: sent ? "terkirim" : tenant?.telegram_chat_id ? "gagal" : "tidak_tersedia",
    payload: {
      invoice_no: inv.invoice_no,
      amount: total,
      message: messageText,
    },
  });

  revalidatePath("/notifications");
  return {
    success: true,
    message: sent
      ? "Pengingat berhasil dikirim melalui Telegram."
      : logError
        ? "Pengingat tidak terkirim dan gagal dicatat; tagihan tidak berubah."
        : "Pengingat belum terkirim melalui Telegram, tetapi aktivitasnya dicatat.",
  };
}

