"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { notifyTenant } from "@/lib/telegram";

export async function sendManualReminder(formData: FormData) {
  const sb = supabaseServer();
  const invoiceId = String(formData.get("invoice_id"));
  const customMessage = String(formData.get("message") || "").trim();

  // Get invoice details with tenant info
  const { data: inv, error } = await sb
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

  let sent = false;
  if (tenant?.telegram_chat_id) {
    await notifyTenant(tenant.telegram_chat_id, messageText);
    sent = true;
  }

  // Insert log
  await sb.from("notification_logs").insert({
    tenant_id: tenant?.id || null,
    kind: "Pengingat Tagihan",
    channel: tenant?.telegram_chat_id ? "telegram" : "sistem",
    status: sent ? "terkirim" : "tercatat di log",
    payload: {
      invoice_no: inv.invoice_no,
      amount: total,
      message: messageText,
    },
  });

  revalidatePath("/notifications");
  return { success: true, message: "Notifikasi pengingat berhasil dikirim/dicatat." };
}

