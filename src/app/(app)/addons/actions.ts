"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type AddonActionResult =
  | { success: true; message: string }
  | { error: string };

async function requireOwnerSession(): Promise<
  { sb: ReturnType<typeof supabaseServer>; ownerId: string } | { error: string }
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
    return {
      error: "Akses ditolak. Hanya pemilik kos yang dapat mengelola katalog add-on.",
    };
  }

  return { sb, ownerId: user.id };
}

function parseAddonInput(formData: FormData):
  | { name: string; monthlyPrice: number }
  | { error: string } {
  const name = String(formData.get("name") || "").trim();
  const priceRaw = String(formData.get("monthly_price") || "").trim();
  const monthlyPrice = Number(priceRaw);

  if (name.length < 2) {
    return { error: "Nama fasilitas add-on minimal 2 karakter." };
  }
  if (name.length > 80) {
    return { error: "Nama fasilitas add-on maksimal 80 karakter." };
  }
  if (
    priceRaw === "" ||
    !Number.isFinite(monthlyPrice) ||
    monthlyPrice < 0 ||
    !Number.isInteger(monthlyPrice)
  ) {
    return { error: "Tarif bulanan harus berupa angka bulat >= Rp0." };
  }

  return { name, monthlyPrice };
}

export async function createAddon(
  formData: FormData
): Promise<AddonActionResult> {
  const session = await requireOwnerSession();
  if ("error" in session) {
    return { error: session.error };
  }

  const parsed = parseAddonInput(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
  }

  const { error } = await session.sb.from("addon_catalog").insert({
    name: parsed.name,
    monthly_price: parsed.monthlyPrice,
    is_active: true,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        error: `Add-on "${parsed.name}" sudah ada di katalog.`,
      };
    }
    if (error.code === "42P01") {
      return {
        error:
          "Tabel addon_catalog belum tersedia. Jalankan migrasi supabase/migration_addon_catalog.sql di Supabase SQL Editor terlebih dahulu.",
      };
    }
    return { error: "Gagal menambah add-on: " + error.message };
  }

  revalidatePath("/addons");
  return {
    success: true,
    message: `Add-on "${parsed.name}" berhasil ditambahkan ke katalog.`,
  };
}

export async function updateAddon(
  formData: FormData
): Promise<AddonActionResult> {
  const session = await requireOwnerSession();
  if ("error" in session) {
    return { error: session.error };
  }

  const id = String(formData.get("id") || "").trim();
  if (!id) {
    return { error: "ID add-on tidak valid." };
  }

  const parsed = parseAddonInput(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
  }

  const isActiveVal = String(formData.get("is_active") || "true") === "true";

  const { error } = await session.sb
    .from("addon_catalog")
    .update({
      name: parsed.name,
      monthly_price: parsed.monthlyPrice,
      is_active: isActiveVal,
    })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return {
        error: `Nama add-on "${parsed.name}" sudah digunakan item lain.`,
      };
    }
    return { error: "Gagal memperbarui add-on: " + error.message };
  }

  revalidatePath("/addons");
  return {
    success: true,
    message: `Add-on "${parsed.name}" berhasil diperbarui.`,
  };
}

export async function toggleAddonStatus(
  id: string,
  nextActive: boolean
): Promise<AddonActionResult> {
  const session = await requireOwnerSession();
  if ("error" in session) {
    return { error: session.error };
  }

  if (!id.trim()) {
    return { error: "ID add-on tidak valid." };
  }

  const { error } = await session.sb
    .from("addon_catalog")
    .update({ is_active: nextActive })
    .eq("id", id);

  if (error) {
    return { error: "Gagal mengubah status add-on: " + error.message };
  }

  revalidatePath("/addons");
  return {
    success: true,
    message: nextActive
      ? "Add-on berhasil diaktifkan kembali."
      : "Add-on berhasil dinonaktifkan.",
  };
}
