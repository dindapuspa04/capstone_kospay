"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTenantAuth } from "@/lib/auth";
import { getIssueDate, getTodayWIB } from "@/lib/date";
import { calcFine } from "@/lib/fine";
import {
  ALLOWED_PROOF_MIME_TYPES,
  MAX_PROOF_BYTES,
  buildReceiptStoragePath,
  buildTransferTimestampWib,
  canUploadForInvoice,
  detectImageFormatFromBytes,
  validateTransferDateWib,
} from "@/lib/payment-upload";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import type { DbInvoiceStatus, DbPaymentStatus } from "@/types/portal";

export interface SubmitPaymentProofResult {
  error?: string;
}

export async function submitPaymentProofAction(
  invoiceId: string,
  formData: FormData
): Promise<SubmitPaymentProofResult> {
  const auth = await getTenantAuth();
  if (auth.status !== "ok") {
    return {
      error: "Akses ditolak. Masuk dengan akun penghuni yang terhubung.",
    };
  }

  const transferDate = String(formData.get("transferDate") || "").trim();
  const proofFile = formData.get("proof");

  if (!(proofFile instanceof File) || proofFile.size === 0) {
    return { error: "Foto bukti transfer wajib dipilih." };
  }

  if (
    !ALLOWED_PROOF_MIME_TYPES.includes(
      proofFile.type as (typeof ALLOWED_PROOF_MIME_TYPES)[number]
    )
  ) {
    return { error: "Format file harus JPG atau PNG." };
  }

  if (proofFile.size > MAX_PROOF_BYTES) {
    return { error: "Ukuran file bukti transfer maksimal 5 MB." };
  }

  const arrayBuffer = await proofFile.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detectedExt = detectImageFormatFromBytes(bytes);

  if (!detectedExt) {
    return {
      error: "Isi berkas bukan gambar JPG atau PNG yang valid.",
    };
  }

  const expectedExt = proofFile.type === "image/png" ? "png" : "jpg";
  if (detectedExt !== expectedExt) {
    return {
      error: "Ekstensi dan isi berkas gambar tidak sesuai (harus JPG atau PNG).",
    };
  }

  const sb = supabaseServer();
  const { data: invoiceRow, error: invoiceFetchErr } = await sb
    .from("invoices")
    .select(
      "id, due_date, rent, items_snapshot, status, contracts!inner(tenant_id), payments(id, status)"
    )
    .eq("id", invoiceId)
    .eq("contracts.tenant_id", auth.userId)
    .maybeSingle();

  if (invoiceFetchErr || !invoiceRow) {
    return {
      error: "Tagihan tidak ditemukan atau bukan milik akun penghuni Anda.",
    };
  }

  const dbStatus = invoiceRow.status as DbInvoiceStatus;
  const attempts = (invoiceRow.payments ?? []) as Array<{
    id: string;
    status: DbPaymentStatus;
  }>;

  if (!canUploadForInvoice(dbStatus, attempts)) {
    return {
      error:
        "Tagihan ini sudah lunas atau sedang menunggu verifikasi pemilik kos.",
    };
  }

  const issuedDate = getIssueDate(invoiceRow.due_date);
  const todayWib = getTodayWIB();
  const dateErr = validateTransferDateWib(transferDate, issuedDate, todayWib);
  if (dateErr) {
    return { error: dateErr };
  }

  const rent = Number(invoiceRow.rent);
  const snapshotItems = Array.isArray((invoiceRow as any).items_snapshot)
    ? (invoiceRow as any).items_snapshot as Array<{ name: string; amount: number }>
    : [];
  const principal = snapshotItems.length > 0
    ? snapshotItems.reduce((sum, item) => sum + Number(item.amount), 0)
    : rent;
  const fine = calcFine(invoiceRow.due_date, transferDate);
  const totalAmount = principal + fine;
  const storagePath = buildReceiptStoragePath(
    auth.userId,
    invoiceId,
    detectedExt
  );
  const transferAt = buildTransferTimestampWib(transferDate);

  const admin = supabaseAdmin();

  // 1. Upload file to private bucket "receipts"
  const { error: uploadErr } = await admin.storage
    .from("receipts")
    .upload(storagePath, bytes, {
      contentType: proofFile.type,
      upsert: false,
    });

  if (uploadErr) {
    return {
      error: "Gagal mengunggah bukti transfer: " + uploadErr.message,
    };
  }

  // 2. Insert payment record with status = 'menunggu'
  const { data: insertedPayment, error: paymentErr } = await admin
    .from("payments")
    .insert({
      invoice_id: invoiceId,
      amount: totalAmount,
      transfer_at: transferAt,
      proof_url: storagePath,
      status: "menunggu",
    })
    .select("id")
    .single();

  if (paymentErr || !insertedPayment) {
    await admin.storage.from("receipts").remove([storagePath]);

    if (paymentErr?.code === "23505") {
      return {
        error:
          "Bukti pembayaran untuk tagihan ini sudah dikirim dan sedang menunggu verifikasi pemilik kos.",
      };
    }

    return {
      error:
        "Gagal menyimpan data pembayaran: " +
        (paymentErr?.message ?? "Unknown error"),
    };
  }

  // 3. Update invoice status to 'menunggu_verifikasi'
  const { error: updateInvoiceErr } = await admin
    .from("invoices")
    .update({ status: "menunggu_verifikasi" })
    .eq("id", invoiceId)
    .eq("status", "belum_bayar");

  if (updateInvoiceErr) {
    await admin.from("payments").delete().eq("id", insertedPayment.id);
    await admin.storage.from("receipts").remove([storagePath]);
    return {
      error:
        "Gagal memperbarui status tagihan: " + updateInvoiceErr.message,
    };
  }

  revalidatePath("/");
  revalidatePath("/tagihan");
  revalidatePath(`/tagihan/${invoiceId}`);
  redirect(`/tagihan/${invoiceId}`);
}
