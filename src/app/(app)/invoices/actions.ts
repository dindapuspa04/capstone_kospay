"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function generateMonthlyInvoices(period: string) {
  const sb = supabaseAdmin();

  // Get all active contracts with their rooms
  const { data: activeContracts, error: contractError } = await sb
    .from("contracts")
    .select("id,due_day,monthly_rent,rooms(code)")
    .eq("active", true);

  if (contractError) {
    throw new Error(contractError.message);
  }

  if (!activeContracts || activeContracts.length === 0) {
    throw new Error("Tidak ada kontrak sewa yang aktif.");
  }

  // Get existing invoices for this period
  const { data: existingInvoices } = await sb
    .from("invoices")
    .select("contract_id")
    .eq("period", period);

  const existingContractIds = new Set(
    (existingInvoices || []).map((i) => i.contract_id)
  );

  const toCreate: any[] = [];
  const [yearStr, monthStr] = period.split("-");

  for (const c of activeContracts as any[]) {
    if (existingContractIds.has(c.id)) continue;

    const day = Math.min(28, Math.max(1, Number(c.due_day || 1)));
    const dayStr = String(day).padStart(2, "0");
    const dueDate = `${yearStr}-${monthStr}-${dayStr}`;
    const roomCode = c.rooms?.code || "KM";
    const invoiceNo = `INV-${yearStr}${monthStr}-${roomCode}`;

    toCreate.push({
      invoice_no: invoiceNo,
      contract_id: c.id,
      period,
      due_date: dueDate,
      rent: c.monthly_rent,
      fine: 0,
      status: "belum_bayar",
    });
  }

  if (toCreate.length === 0) {
    return { created: 0, message: "Semua kontrak aktif sudah memiliki tagihan untuk periode ini." };
  }

  const { error: insertError } = await sb.from("invoices").insert(toCreate);

  if (insertError) {
    throw new Error("Gagal membuat tagihan: " + insertError.message);
  }

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  return { created: toCreate.length, message: `Berhasil membuat ${toCreate.length} tagihan baru.` };
}

export async function createManualInvoice(formData: FormData) {
  const sb = supabaseAdmin();
  const contractId = String(formData.get("contract_id"));
  const period = String(formData.get("period"));
  const dueDate = String(formData.get("due_date"));
  const rent = Number(formData.get("rent"));

  if (!contractId || !period || !dueDate || !rent) {
    throw new Error("Semua kolom bertanda * wajib diisi.");
  }

  const rand = Math.floor(100 + Math.random() * 900);
  const invoiceNo = `INV-${period.replace(/-/g, "")}-M${rand}`;

  const { error } = await sb.from("invoices").insert({
    invoice_no: invoiceNo,
    contract_id: contractId,
    period,
    due_date: dueDate,
    rent,
    fine: 0,
    status: "belum_bayar",
  });

  if (error) {
    if (error.code === "23505") {
      throw new Error(`Tagihan untuk kontrak ini pada periode ${period} sudah pernah dibuat.`);
    }
    throw new Error(error.message);
  }

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
}

export async function markAsPaid(invoiceId: string) {
  const sb = supabaseAdmin();

  // Get invoice details
  const { data: inv, error: invErr } = await sb
    .from("invoices")
    .select("rent,fine")
    .eq("id", invoiceId)
    .single();

  if (invErr || !inv) {
    throw new Error("Invoice tidak ditemukan.");
  }

  const totalAmount = Number(inv.rent) + Number(inv.fine);

  // Update invoice status to 'lunas'
  const { error } = await sb
    .from("invoices")
    .update({ status: "lunas" })
    .eq("id", invoiceId);

  if (error) {
    throw new Error(error.message);
  }

  // Record payment history
  const { data: { user } } = await sb.auth.getUser();
  await sb.from("payments").insert({
    invoice_id: invoiceId,
    amount: totalAmount,
    transfer_at: new Date().toISOString(),
    status: "disetujui",
    reviewed_by: user?.id,
    reviewed_at: new Date().toISOString(),
    note: "Pembayaran langsung / tunai (Diverifikasi oleh Pemilik)",
  });

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  revalidatePath("/payments");
}

