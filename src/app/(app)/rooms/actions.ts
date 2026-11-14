"use server";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function createRoom(formData: FormData) {
  const sb = supabaseAdmin();
  const code = String(formData.get("code")).trim().toUpperCase();
  const wing = String(formData.get("wing")).trim().toUpperCase();
  const floor = Number(formData.get("floor"));
  const price = Number(formData.get("price"));
  const facilitiesRaw = String(formData.get("facilities") || "");
  const facilities = facilitiesRaw
    ? facilitiesRaw.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  if (!code || !wing || !floor || !price) {
    return { error: "Semua kolom bertanda * wajib diisi." };
  }

  const { error } = await sb.from("rooms").insert({
    code,
    wing,
    floor,
    price,
    status: "kosong",
    facilities,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        error: `Kamar ${code} sudah terdaftar di database. Kamar A01-A07 dan B01-B07 sudah ada secara default. Silakan gunakan nomor kamar baru (misal: A08, B08, C01) atau gunakan tombol "Edit Kamar" untuk mengubah data kamar ${code}.`,
      };
    }
    if (error.message.includes("row-level security")) {
      return {
        error: "Akses ditolak oleh Row Level Security (RLS). Harap jalankan script pembuka RLS di Supabase SQL Editor.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/rooms");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateRoom(formData: FormData) {
  const sb = supabaseAdmin();
  const id = String(formData.get("id"));
  const price = Number(formData.get("price"));
  const status = String(formData.get("status"));
  const facilitiesRaw = String(formData.get("facilities") || "");
  const facilities = facilitiesRaw
    ? facilitiesRaw.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const { error } = await sb
    .from("rooms")
    .update({
      price,
      status,
      facilities,
    })
    .eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/rooms");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteRoom(id: string) {
  const sb = supabaseAdmin();
  // Check if room has contracts
  const { data: contracts } = await sb
    .from("contracts")
    .select("id")
    .eq("room_id", id);

  if (contracts && contracts.length > 0) {
    return {
      error: "Kamar tidak bisa dihapus karena masih memiliki riwayat kontrak.",
    };
  }

  const { error } = await sb.from("rooms").delete().eq("id", id);
  if (error) {
    return { error: error.message };
  }

  revalidatePath("/rooms");
  revalidatePath("/dashboard");
  return { success: true };
}

