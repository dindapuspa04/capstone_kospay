"use server";

import { revalidatePath } from "next/cache";
import { getTenantAuth } from "@/lib/auth";
import { getTodayWIB } from "@/lib/date";
import {
  ALLOWED_PROOF_MIME_TYPES,
  MAX_PROOF_BYTES,
  detectImageFormatFromBytes,
} from "@/lib/payment-upload";
import { getActiveContract } from "@/lib/queries";
import { supabaseAdmin } from "@/lib/supabase/admin";

export interface CreateTicketResult {
  success?: boolean;
  ticketNo?: string;
  error?: string;
}

const VALID_CATEGORIES = new Set([
  "Listrik",
  "Air",
  "WiFi",
  "Fasilitas Kamar",
  "AC & Pendingin",
  "Kebersihan",
  "Lainnya",
]);

const VALID_PRIORITIES = new Set(["rendah", "sedang", "tinggi", "darurat"]);

export async function createTenantTicketAction(
  formData: FormData
): Promise<CreateTicketResult> {
  const auth = await getTenantAuth();
  if (auth.status !== "ok") {
    return {
      error: "Akses ditolak. Masuk dengan akun penghuni yang terhubung.",
    };
  }

  const categoryRaw = String(formData.get("category") || "").trim();
  const priorityRaw = String(formData.get("priority") || "sedang").trim();
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const photo = formData.get("photo");

  if (!categoryRaw || !VALID_CATEGORIES.has(categoryRaw)) {
    return { error: "Pilih kategori keluhan yang valid." };
  }
  if (!title || title.length < 3) {
    return { error: "Judul keluhan minimal 3 karakter." };
  }
  const priority = VALID_PRIORITIES.has(priorityRaw) ? priorityRaw : "sedang";

  let photoPath: string | null = null;
  const admin = supabaseAdmin();

  if (photo instanceof File && photo.size > 0) {
    if (
      !ALLOWED_PROOF_MIME_TYPES.includes(
        photo.type as (typeof ALLOWED_PROOF_MIME_TYPES)[number]
      )
    ) {
      return { error: "Format foto bukti harus JPG atau PNG." };
    }
    if (photo.size > MAX_PROOF_BYTES) {
      return { error: "Ukuran foto bukti maksimal 5 MB." };
    }

    const bytes = new Uint8Array(await photo.arrayBuffer());
    const detectedExt = detectImageFormatFromBytes(bytes);
    if (!detectedExt) {
      return { error: "Isi berkas bukan gambar JPG atau PNG yang valid." };
    }
    const expectedExt = photo.type === "image/png" ? "png" : "jpg";
    if (detectedExt !== expectedExt) {
      return {
        error: "Ekstensi dan isi berkas gambar tidak sesuai (harus JPG atau PNG).",
      };
    }

    photoPath = `tickets/${auth.userId}/${Date.now()}.${detectedExt}`;
    const { error: uploadErr } = await admin.storage
      .from("receipts")
      .upload(photoPath, bytes, {
        contentType: photo.type,
        upsert: false,
      });

    if (uploadErr) {
      return {
        error: "Gagal mengunggah foto bukti: " + uploadErr.message,
      };
    }
  }

  const activeContract = await getActiveContract(auth.userId);
  const todayCompact = getTodayWIB().replace(/-/g, "");
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ticketNo = `TCK-${todayCompact}-${rand}`;

  const basePayload = {
    ticket_no: ticketNo,
    room_id: activeContract?.roomId ?? null,
    reporter_id: auth.userId,
    category: categoryRaw,
    priority,
    title,
    description: description || null,
    status: "dilaporkan" as const,
  };

  let insertErr = null as { code?: string; message: string } | null;

  if (photoPath) {
    const firstTry = await admin.from("tickets").insert({
      ...basePayload,
      photo_url: photoPath,
    });
    insertErr = firstTry.error;

    if (
      insertErr &&
      (insertErr.code === "42703" || insertErr.message.includes("photo_url"))
    ) {
      const descWithTag = description
        ? `${description}\n\n[Foto Bukti: ${photoPath}]`
        : `[Foto Bukti: ${photoPath}]`;

      const fallbackTry = await admin.from("tickets").insert({
        ...basePayload,
        description: descWithTag,
      });
      insertErr = fallbackTry.error;
    }
  } else {
    const res = await admin.from("tickets").insert(basePayload);
    insertErr = res.error;
  }

  if (insertErr) {
    if (photoPath) {
      await admin.storage.from("receipts").remove([photoPath]);
    }
    return {
      error: "Gagal mengirim tiket keluhan: " + insertErr.message,
    };
  }

  revalidatePath("/");
  revalidatePath("/keluhan");
  return { success: true, ticketNo };
}
