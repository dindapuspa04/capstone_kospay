"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { notifyTenant } from "@/lib/telegram";
export async function approve(id: string, chatId: number | null) {
  const { error } = await supabaseServer().rpc("approve_payment", { p_id: id });
  if (error) throw new Error(error.message);
  if (chatId) await notifyTenant(chatId, "✅ Pembayaran sewa Anda telah diverifikasi. Kuitansi tersedia di portal.");
  revalidatePath("/payments");
}
export async function reject(id: string, chatId: number | null) {
  const { error } = await supabaseServer().rpc("reject_payment", { p_id: id, p_note: "Bukti tidak valid" });
  if (error) throw new Error(error.message);
  if (chatId) await notifyTenant(chatId, "❌ Bukti pembayaran ditolak. Silakan unggah ulang.");
  revalidatePath("/payments");
}
