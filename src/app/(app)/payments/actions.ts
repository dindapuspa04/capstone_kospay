"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { notifyTenant } from "@/lib/telegram";

export type PaymentReviewResult =
  | {
      success: true;
      notified: boolean;
      message: string;
    }
  | { error: string };

async function getTenantChatInfoForPayment(paymentId: string): Promise<{
  chatId: number | null;
  invoiceNo: string | null;
  tenantId: string | null;
}> {
  try {
    const admin = supabaseAdmin();
    const { data } = await admin
      .from("payments")
      .select(
        "id, invoices(invoice_no, contracts(profiles(id, telegram_chat_id)))"
      )
      .eq("id", paymentId)
      .maybeSingle();

    const inv = data?.invoices as unknown as {
      invoice_no?: string;
      contracts?: { profiles?: { id?: string; telegram_chat_id?: number | null } | null } | null;
    } | null;

    const profile = inv?.contracts?.profiles;
    const rawChatId = profile?.telegram_chat_id;
    return {
      chatId:
        rawChatId !== null && rawChatId !== undefined ? Number(rawChatId) : null,
      invoiceNo: inv?.invoice_no ?? null,
      tenantId: profile?.id ?? null,
    };
  } catch {
    return { chatId: null, invoiceNo: null, tenantId: null };
  }
}

async function requireOwnerSession(): Promise<
  { sb: ReturnType<typeof supabaseServer>; userId: string } | { error: string }
> {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();

  if (!user) {
    return { error: "Sesi login berakhir. Silakan masuk kembali." };
  }

  const admin = supabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "owner") {
    return { error: "Akses ditolak. Hanya pemilik kos yang dapat memverifikasi pembayaran." };
  }

  return { sb, userId: user.id };
}

export async function approvePayment(
  id: string
): Promise<PaymentReviewResult> {
  const session = await requireOwnerSession();
  if ("error" in session) {
    return { error: session.error };
  }

  const { error } = await session.sb.rpc("approve_payment", { p_id: id });
  if (error) {
    return { error: error.message };
  }

  const notified = await notifyAndLogReview(id, "disetujui");

  revalidatePath("/payments");
  revalidatePath("/invoices");
  revalidatePath("/dashboard");

  return {
    success: true,
    notified,
    message: notified
      ? "Pembayaran disetujui (lunas) dan notifikasi Telegram terkirim."
      : "Pembayaran disetujui (lunas).",
  };
}

export async function rejectPayment(
  id: string,
  note: string
): Promise<PaymentReviewResult> {
  const session = await requireOwnerSession();
  if ("error" in session) {
    return { error: session.error };
  }

  const cleanNote = note.trim();
  if (!cleanNote) {
    return { error: "Alasan penolakan wajib diisi." };
  }
  if (cleanNote.length < 3) {
    return { error: "Alasan penolakan minimal 3 karakter." };
  }

  const { error } = await session.sb.rpc("reject_payment", {
    p_id: id,
    p_note: cleanNote,
  });
  if (error) {
    return { error: error.message };
  }

  const notified = await notifyAndLogReview(id, "ditolak", cleanNote);

  revalidatePath("/payments");
  revalidatePath("/invoices");
  revalidatePath("/dashboard");

  return {
    success: true,
    notified,
    message: notified
      ? "Bukti ditolak, alasan tersimpan, dan notifikasi Telegram terkirim."
      : "Bukti ditolak dan alasan tersimpan. Notifikasi Telegram tidak terkirim; perubahan tetap tersimpan.",
  };
}

async function notifyAndLogReview(
  paymentId: string,
  outcome: "disetujui" | "ditolak",
  rejectionNote?: string
): Promise<boolean> {
  const { chatId, invoiceNo, tenantId } = await getTenantChatInfoForPayment(paymentId);
  const invoiceLabel = invoiceNo ? ` ${invoiceNo}` : "";
  const text = outcome === "disetujui"
    ? `Pembayaran${invoiceLabel} telah diverifikasi dan dinyatakan lunas. Terima kasih.`
    : `Bukti pembayaran${invoiceLabel} belum dapat disetujui. Alasan: ${rejectionNote}. Silakan unggah ulang bukti yang jelas.`;

  const delivered = chatId ? await notifyTenant(chatId, text) : false;
  const deliveryStatus = delivered
    ? "terkirim"
    : chatId
      ? "gagal"
      : "tidak_tersedia";

  try {
    await supabaseAdmin().from("notification_logs").insert({
      tenant_id: tenantId,
      kind: "Hasil Verifikasi Pembayaran",
      channel: chatId ? "telegram" : "sistem",
      status: deliveryStatus,
      payload: {
        payment_id: paymentId,
        invoice_no: invoiceNo,
        outcome,
        rejection_reason: outcome === "ditolak" ? rejectionNote : null,
        message: text,
      },
    });
  } catch {
    // Notification/audit failures must never undo a payment decision.
  }

  return delivered;
}
