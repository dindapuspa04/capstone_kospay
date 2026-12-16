"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

const TICKET_STATUSES = new Set(["dilaporkan", "diproses", "selesai"]);

async function requireOwner(): Promise<ReturnType<typeof supabaseAdmin>> {
  const session = supabaseServer();
  const {
    data: { user },
    error: authError,
  } = await session.auth.getUser();

  if (authError || !user) {
    throw new Error("Sesi login berakhir. Silakan masuk kembali.");
  }

  const { data: profile, error: profileError } = await session
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error("Gagal memeriksa akses pemilik kos: " + profileError.message);
  }
  if (profile?.role !== "owner") {
    throw new Error("Akses ditolak. Hanya pemilik kos yang dapat mengelola tiket.");
  }

  return supabaseAdmin();
}

export async function createTicket(formData: FormData) {
  const sb = await requireOwner();
  const {
    data: { user },
  } = await sb.auth.getUser();

  const roomId = String(formData.get("room_id") || "").trim() || null;
  const category = String(formData.get("category"));
  const priority = String(formData.get("priority") || "sedang");
  const title = String(formData.get("title")).trim();
  const description = String(formData.get("description") || "").trim();

  if (!title) {
    throw new Error("Judul keluhan wajib diisi.");
  }

  const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ticketNo = `TCK-${today}-${rand}`;

  const { error } = await sb.from("tickets").insert({
    ticket_no: ticketNo,
    room_id: roomId,
    reporter_id: user?.id || null,
    category,
    priority,
    title,
    description: description || null,
    status: "dilaporkan",
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/tickets");
}

export async function updateTicketStatus(formData: FormData) {
  const sb = await requireOwner();
  const ticketId = String(formData.get("ticket_id") || "").trim();
  const status = String(formData.get("status") || "").trim();
  const technician = String(formData.get("technician") || "").trim() || null;
  const cost = Number(formData.get("cost") || 0);
  const ownerNote = String(formData.get("owner_note") || "").trim() || null;

  if (!ticketId) {
    throw new Error("ID tiket tidak valid.");
  }
  if (!TICKET_STATUSES.has(status)) {
    throw new Error("Status tiket tidak valid.");
  }
  if (ownerNote && ownerNote.length > 1000) {
    throw new Error("Catatan pemilik maksimal 1000 karakter.");
  }

  const { error } = await sb
    .from("tickets")
    .update({
      status,
      technician,
      cost,
      owner_note: ownerNote,
    })
    .eq("id", ticketId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/tickets");
}

