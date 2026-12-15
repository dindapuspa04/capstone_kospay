"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export async function generateMonthlyInvoices(period: string) {
  await requireInvoiceOwner();
  const sb = supabaseAdmin();

  // Get all active contracts with their rooms
  const { data: activeContracts, error: contractError } = await sb
    .from("contracts")
    .select("id,due_day,monthly_rent,start_date,end_date,rooms(code)")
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
    const composition = await getInvoiceComposition(
      sb,
      c.id,
      Number(c.monthly_rent),
      period
    );

    toCreate.push({
      invoice_no: invoiceNo,
      contract_id: c.id,
      period,
      due_date: dueDate,
      rent: composition.principal,
      fine: 0,
      status: "belum_bayar",
      items_snapshot: composition.itemsSnapshot,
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
  await requireInvoiceOwner();
  const sb = supabaseAdmin();
  const contractId = String(formData.get("contract_id") || "").trim();
  const period = String(formData.get("period") || "").trim();
  const dueDate = String(formData.get("due_date") || "").trim();

  if (!contractId || !period || !dueDate) {
    throw new Error("Semua kolom bertanda * wajib diisi.");
  }

  const { data: contract, error: contractError } = await sb
    .from("contracts")
    .select("id,monthly_rent,active")
    .eq("id", contractId)
    .maybeSingle();

  if (contractError || !contract) {
    throw new Error("Kontrak tidak ditemukan.");
  }
  if (!contract.active) {
    throw new Error("Tagihan hanya dapat dibuat untuk kontrak aktif.");
  }

  const composition = await getInvoiceComposition(
    sb,
    contractId,
    Number(contract.monthly_rent),
    period
  );

  const rand = Math.floor(100 + Math.random() * 900);
  const invoiceNo = `INV-${period.replace(/-/g, "")}-M${rand}`;

  const { error } = await sb.from("invoices").insert({
    invoice_no: invoiceNo,
    contract_id: contractId,
    period,
    due_date: dueDate,
    rent: composition.principal,
    fine: 0,
    status: "belum_bayar",
    items_snapshot: composition.itemsSnapshot,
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
  await requireInvoiceOwner();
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

type InvoiceItemSnapshot = {
  kind: "rent" | "addon";
  name: string;
  amount: number;
};

async function getInvoiceComposition(
  sb: ReturnType<typeof supabaseAdmin>,
  contractId: string,
  monthlyRent: number,
  period: string
): Promise<{ principal: number; itemsSnapshot: InvoiceItemSnapshot[] }> {
  const [yearStr, monthStr] = period.split("-").map(Number);
  const periodStart = `${period}-01`;
  const nextMonth = monthStr === 12
    ? `${yearStr + 1}-01-01`
    : `${yearStr}-${String(monthStr + 1).padStart(2, "0")}-01`;
  const periodEndDate = new Date(`${nextMonth}T00:00:00Z`);
  periodEndDate.setUTCDate(periodEndDate.getUTCDate() - 1);
  const periodEnd = periodEndDate.toISOString().slice(0, 10);

  const { data: rows, error } = await sb
    .from("contract_addons")
    .select("addon_id, price_snapshot, active_from, active_to, addon_catalog(name)")
    .eq("contract_id", contractId);

  if (error && error.code !== "42P01") {
    throw new Error("Gagal memuat add-on kontrak: " + error.message);
  }

  const activeAddons = (rows ?? []).filter((row: any) =>
    String(row.active_from) <= periodEnd &&
    (!row.active_to || String(row.active_to) >= periodStart)
  );

  const itemsSnapshot: InvoiceItemSnapshot[] = [
    { kind: "rent", name: "Sewa kamar", amount: monthlyRent },
  ];

  for (const row of activeAddons as any[]) {
    itemsSnapshot.push({
      kind: "addon",
      name: row.addon_catalog?.name ?? "Add-on",
      amount: Number(row.price_snapshot),
    });
  }

  const principal = itemsSnapshot.reduce((sum, item) => sum + item.amount, 0);
  return { principal, itemsSnapshot };
}

async function requireInvoiceOwner(): Promise<void> {
  const session = supabaseServer();
  const { data: { user } } = await session.auth.getUser();
  if (!user) throw new Error("Sesi login berakhir. Silakan masuk kembali.");

  const admin = supabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "owner") {
    throw new Error("Akses ditolak. Hanya pemilik kos yang dapat mengelola tagihan.");
  }
}

