"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { getTenantAuth } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export interface TelegramLinkResult {
  code?: string;
  expiresAt?: string;
  error?: string;
}

export interface UnlinkTelegramResult {
  success?: boolean;
  error?: string;
}

function generateShortTelegramCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `KSP-${suffix}`;
}

export async function generateTelegramLinkCodeAction(): Promise<TelegramLinkResult> {
  const auth = await getTenantAuth();
  if (auth.status !== "ok") {
    return { error: "Akses ditolak." };
  }

  let admin: ReturnType<typeof supabaseAdmin>;
  try {
    admin = supabaseAdmin();
  } catch (err: any) {
    return {
      error: err?.message || "Konfigurasi server penautan belum lengkap.",
    };
  }

  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const code = generateShortTelegramCode();

  // Invalidasi kode lama yang belum dipakai milik tenant ini
  const { error: invalidateErr } = await admin
    .from("telegram_link_codes")
    .update({ expires_at: nowIso })
    .eq("tenant_id", auth.userId)
    .is("used_at", null);

  if (invalidateErr) {
    if (invalidateErr.code === "42P01") {
      return {
        error:
          "Tabel telegram_link_codes belum tersedia. Jalankan migrasi supabase/migration_portal_features.sql di Supabase SQL Editor terlebih dahulu.",
      };
    }
    return { error: "Gagal menyiapkan kode verifikasi: " + invalidateErr.message };
  }

  const { error: insertErr } = await admin.from("telegram_link_codes").insert({
    tenant_id: auth.userId,
    code,
    expires_at: expiresAt,
  });

  if (insertErr) {
    return { error: "Gagal menyimpan kode verifikasi: " + insertErr.message };
  }

  revalidatePath("/akun");
  return { code, expiresAt };
}

export async function unlinkTelegramAction(): Promise<UnlinkTelegramResult> {
  const auth = await getTenantAuth();
  if (auth.status !== "ok") {
    return { error: "Akses ditolak." };
  }

  const admin = supabaseAdmin();
  const { error } = await admin
    .from("profiles")
    .update({ telegram_chat_id: null })
    .eq("id", auth.userId);

  if (error) {
    return { error: "Gagal memutuskan tautan Telegram: " + error.message };
  }

  revalidatePath("/akun");
  return { success: true };
}
