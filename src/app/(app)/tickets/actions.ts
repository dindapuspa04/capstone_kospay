"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function createTicket(formData: FormData) {
  const sb = supabaseAdmin();
  const { data: { user } } = await sb.auth.getUser();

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
  const sb = supabaseAdmin();
  const ticketId = String(formData.get("ticket_id"));
  const status = String(formData.get("status"));
  const technician = String(formData.get("technician") || "").trim() || null;
  const cost = Number(formData.get("cost") || 0);

  const { error } = await sb
    .from("tickets")
    .update({
      status,
      technician,
      cost,
    })
    .eq("id", ticketId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/tickets");
}

