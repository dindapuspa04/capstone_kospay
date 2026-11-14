"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function createContract(formData: FormData) {
  const sb = supabaseAdmin();

  const roomId = String(formData.get("room_id"));
  const existingTenantId = String(formData.get("existing_tenant_id") || "");
  const newTenantName = String(formData.get("tenant_name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const telegram = String(formData.get("telegram") || "").trim().replace(/^@/, "");
  const startDate = String(formData.get("start_date"));
  const endDate = String(formData.get("end_date") || "").trim() || null;
  const dueDay = Math.min(28, Math.max(1, Number(formData.get("due_day") || 1)));
  const monthlyRent = Number(formData.get("monthly_rent"));

  if (!roomId || !startDate || !monthlyRent) {
    return { error: "Lengkapi data kamar, tanggal mulai, dan harga sewa." };
  }

  let tenantId = existingTenantId;

  // If registering a new tenant
  if (!tenantId) {
    if (!newTenantName) {
      return { error: "Nama penghuni wajib diisi." };
    }

    const { data: newProfile, error: profileError } = await sb
      .from("profiles")
      .insert({
        full_name: newTenantName,
        role: "tenant",
        phone: phone || null,
        telegram_username: telegram || null,
      })
      .select("id")
      .single();

    if (profileError) {
      if (profileError.message.includes("foreign key") || profileError.code === "23503") {
        return {
          error:
            "Supabase membutuhkan relasi Auth. Silakan jalankan query di Supabase SQL Editor: ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey; ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();",
        };
      }
      return { error: "Gagal menyimpan profil penghuni: " + profileError.message };
    }

    tenantId = newProfile.id;
  }

  // Generate contract number: KOS-YYYYMM-XXXX
  const rand = Math.floor(1000 + Math.random() * 9000);
  const contractNo = `KOS-${startDate.replace(/-/g, "").slice(0, 6)}-${rand}`;

  // Insert contract
  const { error: contractError } = await sb.from("contracts").insert({
    contract_no: contractNo,
    room_id: roomId,
    tenant_id: tenantId,
    start_date: startDate,
    end_date: endDate,
    due_day: dueDay,
    monthly_rent: monthlyRent,
    auto_renew: true,
    active: true,
  });

  if (contractError) {
    if (contractError.message.includes("no_overlap") || contractError.code === "23P01") {
      return {
        error: "Kamar ini sudah memiliki kontrak aktif pada tanggal yang dipilih (Proteksi Bentrok / Overlap Protection). Silakan pilih kamar kosong lain atau akhiri kontrak sebelumnya.",
      };
    }
    return { error: "Gagal membuat kontrak: " + contractError.message };
  }

  // Update room status to 'terisi'
  await sb.from("rooms").update({ status: "terisi" }).eq("id", roomId);

  revalidatePath("/contracts");
  revalidatePath("/rooms");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function terminateContract(contractId: string, roomId: string) {
  const sb = supabaseAdmin();

  const { error: contractError } = await sb
    .from("contracts")
    .update({ active: false, end_date: new Date().toISOString().slice(0, 10) })
    .eq("id", contractId);

  if (contractError) {
    return { error: contractError.message };
  }

  // Update room status back to 'kosong'
  await sb.from("rooms").update({ status: "kosong" }).eq("id", roomId);

  revalidatePath("/contracts");
  revalidatePath("/rooms");
  revalidatePath("/dashboard");
  return { success: true };
}

