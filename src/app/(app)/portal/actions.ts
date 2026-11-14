"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
export async function submitProof(fd: FormData) {
  const sb = supabaseServer();
  const invoiceId = String(fd.get("invoice_id")), amount = Number(fd.get("amount"));
  const date = String(fd.get("transfer_date")), file = fd.get("proof") as File;
  if (!file || file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png"].includes(file.type)) throw new Error("Berkas JPG/PNG maks 5MB");
  const { data: { user } } = await sb.auth.getUser();
  const path = `${user!.id}/${invoiceId}-${Date.now()}.${file.type === "image/png" ? "png" : "jpg"}`;
  const up = await sb.storage.from("receipts").upload(path, file);
  if (up.error) throw new Error(up.error.message);
  const { error } = await sb.from("payments").insert({ invoice_id: invoiceId, amount, transfer_at: date, proof_url: path });
  if (error) throw new Error(error.code === "23505" ? "Sudah ada pengajuan aktif untuk invoice ini" : error.message);
  await sb.from("invoices").update({ status: "menunggu_verifikasi" }).eq("id", invoiceId);
  revalidatePath("/portal");
}
