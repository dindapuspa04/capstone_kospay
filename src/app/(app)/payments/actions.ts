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
}> {
  try {
    const admin = supabaseAdmin();
    const { data } = await admin
      .from("payments")
      .select(
        "id, invoices(invoice_no, contracts(profiles(telegram_chat_id)))"
      )
      .eq("id", paymentId)
      .maybeSingle();

    const inv = data?.invoices as unknown as {
      invoice_no?: string;
      contracts?: { profiles?: { telegram_chat_id?: number | null } | null } | null;
    } | null;

    const rawChatId = inv?.contracts?.profiles?.telegram_chat_id;
    return {
      chatId:
        rawChatId !== null && rawChatId !== undefined ? Number(rawChatId) : null,
      invoiceNo: inv?.invoice_no ?? null,
    };
  } catch {
    return { chatId: null, invoiceNo: null };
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

  let notified = false;
  try {
    const { chatId, invoiceNo } = await getTenantChatInfoForPayment(id);
    if (chatId) {
      const invLabel = invoiceNo ? ` (${invoiceNo})` : "";
      notified = await notifyTenant(
        chatId,
        `✅ Pembayaran sewa Anda${invLabel} telah diverifikasi lunas. Kuitansi tersedia di portal.`
      );
    }
  } catch {
    notified = false;
  }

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

  let notified = false;
  try {
    const { chatId, invoiceNo } = await getTenantChatInfoForPayment(id);
    if (chatId) {
      const invLabel = invoiceNo ? ` (${invoiceNo})` : "";
      notified = await notifyTenant(
        chatId,
        `❌ Bukti pembayaran${invLabel} ditolak. Alasan: ${cleanNote}. Silakan unggah ulang bukti transfer yang jelas.`
      );
    }
  } catch {
    notified = false;
  }

  revalidatePath("/payments");
  revalidatePath("/invoices");
  revalidatePath("/dashboard");

  return {
    success: true,
    notified,
    message: notified
      ? "Bukti pembayaran ditolak dan notifikasi Telegram terkirim."
      : "Bukti pembayaran ditolak dengan alasan tercatat.",
  };
}
