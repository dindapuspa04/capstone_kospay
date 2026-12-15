"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { sendTenantInvitationEmail } from "@/lib/email";
import {
  findConflictingInvoicesAfterEndDate,
  getTodayWibIso,
  isIsoDateString,
  type InvoiceIssueCheckRow,
} from "@/lib/contract-lifecycle";
import {
  addCalendarDays,
  buildInviteUrl,
  computeDueDay,
  dateRangesOverlap,
  generateInvitationToken,
  isValidEmail,
  normalizeEmail,
} from "@/lib/invitations";

export type CreateContractResult =
  | {
      success: true;
      contractId: string;
      contractNo: string;
      roomCode: string;
      email: string;
      inviteUrl: string;
      emailSent: boolean;
      emailMessage: string;
    }
  | { error: string };

export type ResendInvitationResult =
  | {
      success: true;
      contractNo: string;
      email: string;
      inviteUrl: string;
      emailSent: boolean;
      emailMessage: string;
    }
  | { error: string };

async function requireOwner(): Promise<{ ownerId: string } | { error: string }> {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();

  if (!user) {
    return { error: "Sesi login telah berakhir. Silakan masuk kembali." };
  }

  const admin = supabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "owner") {
    return { error: "Akses ditolak. Hanya pemilik kos yang dapat mengelola kontrak." };
  }

  return { ownerId: user.id };
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

async function resolveUniqueInvoiceNo(
  sb: ReturnType<typeof supabaseAdmin>,
  period: string,
  roomCode: string
): Promise<string> {
  const baseNo = `INV-${period.replace(/-/g, "")}-${roomCode}`;
  const { data: existing } = await sb
    .from("invoices")
    .select("id")
    .eq("invoice_no", baseNo)
    .maybeSingle();

  if (!existing) return baseNo;

  const rand = Math.floor(100 + Math.random() * 900);
  return `${baseNo}-${rand}`;
}

export async function createContract(
  formData: FormData
): Promise<CreateContractResult> {
  const ownerCheck = await requireOwner();
  if ("error" in ownerCheck) {
    return { error: ownerCheck.error };
  }

  const sb = supabaseAdmin();

  const roomId = String(formData.get("room_id") || "").trim();
  const existingTenantId = String(formData.get("existing_tenant_id") || "").trim();
  const newTenantName = String(formData.get("tenant_name") || "").trim();
  const email = normalizeEmail(String(formData.get("email") || ""));
  const phone = String(formData.get("phone") || "").trim();
  const telegram = String(formData.get("telegram") || "")
    .trim()
    .replace(/^@/, "");
  const startDate = String(formData.get("start_date") || "").trim();
  const endDateRaw = String(formData.get("end_date") || "").trim();
  const endDate = endDateRaw || null;
  const rentRaw = String(formData.get("monthly_rent") || "").trim();
  const monthlyRent = rentRaw ? Number(rentRaw) : 600000;
  const selectedAddonIds = Array.from(
    new Set(
      formData
        .getAll("addon_ids")
        .map((v) => String(v).trim())
        .filter(Boolean)
    )
  );

  // Server-side validation
  if (!roomId) {
    return { error: "Pilih unit kamar kosong terlebih dahulu." };
  }
  if (!email || !isValidEmail(email)) {
    return { error: "Masukkan alamat email penghuni yang valid." };
  }
  if (!isIsoDate(startDate)) {
    return { error: "Tanggal mulai sewa tidak valid." };
  }
  if (endDate !== null) {
    if (!isIsoDate(endDate)) {
      return { error: "Tanggal selesai sewa tidak valid." };
    }
    if (endDate < startDate) {
      return {
        error: "Tanggal selesai harus sama atau setelah tanggal mulai sewa.",
      };
    }
  }
  if (!Number.isFinite(monthlyRent) || monthlyRent <= 0) {
    return { error: "Tarif sewa bulanan harus lebih besar dari Rp0." };
  }

  const dueDay = computeDueDay(startDate);

  // Verify room exists & is 'kosong'
  const { data: room, error: roomErr } = await sb
    .from("rooms")
    .select("id, code, status, price")
    .eq("id", roomId)
    .maybeSingle();

  if (roomErr || !room) {
    return { error: "Unit kamar yang dipilih tidak ditemukan." };
  }
  if (room.status !== "kosong") {
    return {
      error: `Kamar ${room.code} saat ini berstatus "${room.status}" dan tidak dapat disewa.`,
    };
  }

  // Server-side inclusive date range overlap check for the same room
  const { data: activeRoomContracts, error: overlapFetchErr } = await sb
    .from("contracts")
    .select("id, contract_no, start_date, end_date")
    .eq("room_id", roomId)
    .eq("active", true);

  if (overlapFetchErr) {
    return { error: "Gagal memeriksa ketersediaan kamar: " + overlapFetchErr.message };
  }

  const conflicting = (activeRoomContracts ?? []).find((c) =>
    dateRangesOverlap(startDate, endDate, c.start_date, c.end_date)
  );
  if (conflicting) {
    return {
      error: `Kamar ${room.code} sudah memiliki kontrak aktif (${conflicting.contract_no}) yang rentang tanggalnya bentrok (Overlap Protection).`,
    };
  }

  let selectedAddons: Array<{ id: string; name: string; monthly_price: number }> = [];
  if (selectedAddonIds.length > 0) {
    const { data: catalogRows, error: addonFetchErr } = await sb
      .from("addon_catalog")
      .select("id, name, monthly_price")
      .in("id", selectedAddonIds)
      .eq("is_active", true);

    if (addonFetchErr) {
      if (addonFetchErr.code === "42P01") {
        return {
          error:
            "Tabel addon_catalog belum tersedia. Jalankan migrasi supabase/migration_addon_catalog.sql terlebih dahulu.",
        };
      }
      return {
        error: "Gagal memuat katalog add-on: " + addonFetchErr.message,
      };
    }

    selectedAddons = (catalogRows ?? []) as Array<{
      id: string;
      name: string;
      monthly_price: number;
    }>;

    if (selectedAddons.length !== selectedAddonIds.length) {
      return {
        error:
          "Sebagian fasilitas add-on yang dipilih sudah nonaktif atau tidak ditemukan.",
      };
    }
  }

  let tenantId = existingTenantId;
  let tenantName = newTenantName;
  let createdProfileId: string | null = null;
  let createdContractId: string | null = null;
  let createdContractAddons = false;
  let createdInvitationId: string | null = null;
  let createdInvoiceId: string | null = null;
  let roomMarkedOccupied = false;

  async function rollbackAll() {
    if (roomMarkedOccupied) {
      await sb.from("rooms").update({ status: "kosong" }).eq("id", roomId);
    }
    if (createdInvoiceId) {
      await sb.from("invoices").delete().eq("id", createdInvoiceId);
    }
    if (createdInvitationId) {
      await sb.from("tenant_invitations").delete().eq("id", createdInvitationId);
    }
    if (createdContractAddons && createdContractId) {
      await sb.from("contract_addons").delete().eq("contract_id", createdContractId);
    }
    if (createdContractId) {
      await sb.from("contracts").delete().eq("id", createdContractId);
    }
    if (createdProfileId) {
      await sb.from("profiles").delete().eq("id", createdProfileId);
    }
  }

  // Prepare tenant profile
  if (tenantId) {
    const { data: existingProfile, error: profErr } = await sb
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", tenantId)
      .maybeSingle();

    if (profErr || !existingProfile || existingProfile.role !== "tenant") {
      return { error: "Profil penghuni yang dipilih tidak valid." };
    }
    tenantName = existingProfile.full_name;
  } else {
    if (!newTenantName) {
      return { error: "Nama lengkap penghuni wajib diisi." };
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

    if (profileError || !newProfile) {
      if (
        profileError?.message.includes("foreign key") ||
        profileError?.code === "23503"
      ) {
        return {
          error:
            "Supabase membutuhkan relasi Auth. Jalankan query di Supabase SQL Editor: ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey; ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();",
        };
      }
      return {
        error: "Gagal menyimpan profil penghuni: " + (profileError?.message ?? ""),
      };
    }

    tenantId = newProfile.id;
    createdProfileId = newProfile.id;
  }

  // Generate contract number: KOS-YYYYMM-XXXX
  const rand = Math.floor(1000 + Math.random() * 9000);
  const contractNo = `KOS-${startDate.replace(/-/g, "").slice(0, 6)}-${rand}`;

  // 1. Insert contract
  const { data: newContract, error: contractError } = await sb
    .from("contracts")
    .insert({
      contract_no: contractNo,
      room_id: roomId,
      tenant_id: tenantId,
      start_date: startDate,
      end_date: endDate,
      due_day: dueDay,
      monthly_rent: monthlyRent,
      auto_renew: true,
      active: true,
    })
    .select("id")
    .single();

  if (contractError || !newContract) {
    await rollbackAll();
    if (contractError?.message.includes("no_overlap") || contractError?.code === "23P01") {
      return {
        error:
          "Kamar ini sudah memiliki kontrak aktif pada tanggal yang dipilih (Proteksi Bentrok / Overlap Protection). Silakan pilih kamar kosong lain atau akhiri kontrak sebelumnya.",
      };
    }
    return {
      error: "Gagal membuat kontrak: " + (contractError?.message ?? "Unknown error"),
    };
  }
  createdContractId = newContract.id;

  // 1b. Insert selected contract_addons with price_snapshot & active_from = start_date
  if (selectedAddons.length > 0) {
    const addonPayload = selectedAddons.map((addon) => ({
      contract_id: newContract.id,
      addon_id: addon.id,
      price_snapshot: Number(addon.monthly_price),
      active_from: startDate,
      active_to: null,
    }));

    const { error: contractAddonErr } = await sb
      .from("contract_addons")
      .insert(addonPayload);

    if (contractAddonErr) {
      await rollbackAll();
      if (contractAddonErr.code === "42P01") {
        return {
          error:
            "Tabel contract_addons belum tersedia. Jalankan migrasi supabase/migration_contract_addons.sql di Supabase SQL Editor terlebih dahulu.",
        };
      }
      return {
        error:
          "Gagal menyimpan add-on kontrak: " + contractAddonErr.message,
      };
    }
    createdContractAddons = true;
  }

  // 2. Insert tenant_invitations row (token >= 32 chars, expires in 7 days)
  const token = generateInvitationToken();
  const expiresAtIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: newInvitation, error: inviteError } = await sb
    .from("tenant_invitations")
    .insert({
      contract_id: newContract.id,
      email,
      token,
      expires_at: expiresAtIso,
      created_by: ownerCheck.ownerId,
    })
    .select("id")
    .single();

  if (inviteError || !newInvitation) {
    await rollbackAll();
    if (inviteError?.code === "42P01") {
      return {
        error:
          "Tabel tenant_invitations belum tersedia di database. Jalankan file migrasi supabase/migration_tenant_invitations.sql di Supabase SQL Editor terlebih dahulu.",
      };
    }
    return {
      error:
        "Gagal membuat token undangan: " + (inviteError?.message ?? "Unknown error"),
    };
  }
  createdInvitationId = newInvitation.id;

  // 3. Issue first invoice (period = YYYY-MM from start_date, due_date = start_date + 5 days)
  const firstPeriod = startDate.slice(0, 7);
  const firstDueDate = addCalendarDays(startDate, 5);
  const invoiceNo = await resolveUniqueInvoiceNo(sb, firstPeriod, room.code);
  const addonPrincipal = selectedAddons.reduce(
    (sum, addon) => sum + Number(addon.monthly_price),
    0
  );
  const firstInvoiceItems = [
    { kind: "rent", name: "Sewa kamar", amount: monthlyRent },
    ...selectedAddons.map((addon) => ({
      kind: "addon",
      name: addon.name,
      amount: Number(addon.monthly_price),
    })),
  ];

  const { data: newInvoice, error: invoiceError } = await sb
    .from("invoices")
    .insert({
      invoice_no: invoiceNo,
      contract_id: newContract.id,
      period: firstPeriod,
      due_date: firstDueDate,
      rent: monthlyRent + addonPrincipal,
      fine: 0,
      status: "belum_bayar",
      items_snapshot: firstInvoiceItems,
    })
    .select("id")
    .single();

  if (invoiceError || !newInvoice) {
    await rollbackAll();
    return {
      error:
        "Gagal menerbitkan tagihan pertama: " +
        (invoiceError?.message ?? "Unknown error"),
    };
  }
  createdInvoiceId = newInvoice.id;

  // 4. Update room status to 'terisi'
  const { error: roomUpdateError } = await sb
    .from("rooms")
    .update({ status: "terisi" })
    .eq("id", roomId);

  if (roomUpdateError) {
    await rollbackAll();
    return {
      error: "Gagal memperbarui status kamar: " + roomUpdateError.message,
    };
  }
  roomMarkedOccupied = true;

  // 5. Generate invitation link & send email (if email fails, keep contract & token)
  const inviteUrl = buildInviteUrl(token);
  const emailResult = await sendTenantInvitationEmail({
    to: email,
    tenantName,
    roomCode: room.code,
    contractNo,
    inviteUrl,
    expiresAtIso,
    monthlyRent,
    firstDueDate,
  });

  revalidatePath("/contracts");
  revalidatePath("/rooms");
  revalidatePath("/invoices");
  revalidatePath("/dashboard");

  return {
    success: true,
    contractId: newContract.id,
    contractNo,
    roomCode: room.code,
    email,
    inviteUrl,
    emailSent: emailResult.sent,
    emailMessage: emailResult.sent
      ? `Email undangan aktivasi berhasil dikirim ke ${email}.`
      : emailResult.reason,
  };
}

export async function resendInvitation(
  contractId: string
): Promise<ResendInvitationResult> {
  const ownerCheck = await requireOwner();
  if ("error" in ownerCheck) {
    return { error: ownerCheck.error };
  }

  const sb = supabaseAdmin();

  const { data: contract, error: contractErr } = await sb
    .from("contracts")
    .select(
      "id, contract_no, tenant_id, start_date, monthly_rent, active, rooms(code), profiles(full_name)"
    )
    .eq("id", contractId)
    .maybeSingle();

  if (contractErr || !contract) {
    return { error: "Kontrak tidak ditemukan." };
  }
  if (!contract.active) {
    return { error: "Tidak dapat mengirim undangan untuk kontrak yang sudah berakhir." };
  }

  const { data: invitations, error: invErr } = await sb
    .from("tenant_invitations")
    .select("id, email, used_at, created_at")
    .eq("contract_id", contractId)
    .order("created_at", { ascending: false });

  if (invErr) {
    return { error: "Gagal memuat riwayat undangan: " + invErr.message };
  }

  if ((invitations ?? []).some((i) => i.used_at !== null)) {
    return { error: "Akun penghuni untuk kontrak ini sudah diaktivasi." };
  }

  const latestInvitation = invitations?.[0];
  if (!latestInvitation?.email) {
    return {
      error: "Belum ada alamat email undangan yang tercatat untuk kontrak ini.",
    };
  }

  const email = normalizeEmail(latestInvitation.email);
  const nowIso = new Date().toISOString();

  // Invalidate all previous unused tokens for this contract
  const { error: invalidateErr } = await sb
    .from("tenant_invitations")
    .update({ expires_at: nowIso })
    .eq("contract_id", contractId)
    .is("used_at", null);

  if (invalidateErr) {
    return { error: "Gagal menonaktifkan token lama: " + invalidateErr.message };
  }

  // Create fresh invitation token
  const newToken = generateInvitationToken();
  const expiresAtIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { error: insertErr } = await sb.from("tenant_invitations").insert({
    contract_id: contractId,
    email,
    token: newToken,
    expires_at: expiresAtIso,
    created_by: ownerCheck.ownerId,
  });

  if (insertErr) {
    return { error: "Gagal membuat token undangan baru: " + insertErr.message };
  }

  const roomObj = contract.rooms as unknown as { code?: string } | null;
  const profileObj = contract.profiles as unknown as { full_name?: string } | null;
  const inviteUrl = buildInviteUrl(newToken);
  const firstDueDate = addCalendarDays(contract.start_date, 5);

  const emailResult = await sendTenantInvitationEmail({
    to: email,
    tenantName: profileObj?.full_name || "Penghuni",
    roomCode: roomObj?.code || "-",
    contractNo: contract.contract_no,
    inviteUrl,
    expiresAtIso,
    monthlyRent: Number(contract.monthly_rent),
    firstDueDate,
  });

  revalidatePath("/contracts");

  return {
    success: true,
    contractNo: contract.contract_no,
    email,
    inviteUrl,
    emailSent: emailResult.sent,
    emailMessage: emailResult.sent
      ? `Undangan baru berhasil dikirim ke ${email}.`
      : emailResult.reason,
  };
}

export type ContractUpdateResult =
  | {
      success: true;
      message: string;
    }
  | { error: string };

export async function extendContract(
  formData: FormData
): Promise<ContractUpdateResult> {
  const ownerCheck = await requireOwner();
  if ("error" in ownerCheck) {
    return { error: ownerCheck.error };
  }

  const contractId = String(formData.get("contract_id") || "").trim();
  const extendMode = String(formData.get("extend_mode") || "").trim();
  const newEndDateRaw = String(formData.get("new_end_date") || "").trim();

  if (!contractId) {
    return { error: "ID kontrak tidak valid." };
  }

  const sb = supabaseAdmin();
  const { data: contract, error: contractErr } = await sb
    .from("contracts")
    .select("id, contract_no, room_id, start_date, end_date, active")
    .eq("id", contractId)
    .maybeSingle();

  if (contractErr || !contract) {
    return { error: "Kontrak tidak ditemukan." };
  }
  if (!contract.active) {
    return { error: "Hanya kontrak aktif yang dapat diperpanjang." };
  }

  let targetEndDate: string | null = null;
  if (extendMode === "open_ended") {
    targetEndDate = null;
  } else if (extendMode === "shift_date") {
    if (!isIsoDateString(newEndDateRaw)) {
      return { error: "Tanggal berakhir baru tidak valid." };
    }
    if (newEndDateRaw < contract.start_date) {
      return {
        error: `Tanggal berakhir baru harus sama atau setelah tanggal mulai sewa (${contract.start_date}).`,
      };
    }
    if (contract.end_date && newEndDateRaw <= contract.end_date) {
      return {
        error: `Tanggal berakhir baru harus lebih maju dari tanggal berakhir saat ini (${contract.end_date}).`,
      };
    }
    targetEndDate = newEndDateRaw;
  } else {
    return { error: "Pilih opsi perpanjangan kontrak yang valid." };
  }

  // Cek overlap dengan kontrak aktif lain di kamar yang sama
  const { data: otherContracts, error: otherErr } = await sb
    .from("contracts")
    .select("id, contract_no, start_date, end_date")
    .eq("room_id", contract.room_id)
    .eq("active", true)
    .neq("id", contract.id);

  if (otherErr) {
    return { error: "Gagal memeriksa overlap kontrak: " + otherErr.message };
  }

  const overlapping = (otherContracts ?? []).find((other) =>
    dateRangesOverlap(
      contract.start_date,
      targetEndDate,
      other.start_date,
      other.end_date
    )
  );
  if (overlapping) {
    return {
      error: `Perpanjangan bentrok dengan kontrak aktif lain (${overlapping.contract_no}) pada kamar yang sama.`,
    };
  }

  // Jika ada batas tanggal berakhir baru, pastikan tidak ada tagihan yang terbit setelah tanggal tersebut
  if (targetEndDate !== null) {
    const { data: contractInvoices, error: invErr } = await sb
      .from("invoices")
      .select("id, invoice_no, period, due_date, status, created_at")
      .eq("contract_id", contract.id);

    if (invErr) {
      return { error: "Gagal memeriksa tagihan kontrak: " + invErr.message };
    }

    const conflicts = findConflictingInvoicesAfterEndDate(
      (contractInvoices ?? []) as InvoiceIssueCheckRow[],
      targetEndDate
    );
    if (conflicts.length > 0) {
      const list = conflicts.map((i) => `${i.invoice_no} (${i.period})`).join(", ");
      return {
        error: `Tidak dapat menetapkan tanggal akhir ${targetEndDate} karena sudah ada tagihan yang terbit setelah tanggal tersebut: ${list}. Selesaikan atau sesuaikan tagihan tersebut terlebih dahulu.`,
      };
    }
  }

  const { error: updateErr } = await sb
    .from("contracts")
    .update({ end_date: targetEndDate })
    .eq("id", contract.id);

  if (updateErr) {
    if (updateErr.code === "23P01" || updateErr.message.includes("no_overlap")) {
      return {
        error:
          "Perpanjangan kontrak bentrok dengan kontrak lain pada kamar yang sama (Overlap Protection).",
      };
    }
    return { error: "Gagal memperpanjang kontrak: " + updateErr.message };
  }

  revalidatePath("/contracts");
  revalidatePath("/rooms");
  revalidatePath("/dashboard");
  revalidatePath("/invoices");

  return {
    success: true,
    message:
      targetEndDate === null
        ? `Kontrak ${contract.contract_no} diperpanjang tanpa batas waktu (open-ended).`
        : `Kontrak ${contract.contract_no} diperpanjang hingga ${targetEndDate}.`,
  };
}

export async function terminateContract(
  formData: FormData
): Promise<ContractUpdateResult> {
  const ownerCheck = await requireOwner();
  if ("error" in ownerCheck) {
    return { error: ownerCheck.error };
  }

  const contractId = String(formData.get("contract_id") || "").trim();
  const proposedEndDate = String(formData.get("end_date") || "").trim();

  if (!contractId) {
    return { error: "ID kontrak tidak valid." };
  }
  if (!isIsoDateString(proposedEndDate)) {
    return { error: "Tanggal berakhir kontrak wajib diisi dengan format yang valid." };
  }

  const sb = supabaseAdmin();

  const { data: contract, error: contractErr } = await sb
    .from("contracts")
    .select("id, contract_no, room_id, start_date, end_date, active")
    .eq("id", contractId)
    .maybeSingle();

  if (contractErr || !contract) {
    return { error: "Kontrak tidak ditemukan." };
  }
  if (!contract.active) {
    return { error: "Kontrak ini sudah berakhir." };
  }
  if (proposedEndDate < contract.start_date) {
    return {
      error: `Tanggal berakhir tidak boleh lebih awal dari tanggal mulai sewa (${contract.start_date}).`,
    };
  }

  // Cek overlap dengan kontrak aktif lain jika tanggal berakhir digeser
  const { data: otherContracts, error: otherErr } = await sb
    .from("contracts")
    .select("id, contract_no, start_date, end_date")
    .eq("room_id", contract.room_id)
    .eq("active", true)
    .neq("id", contract.id);

  if (otherErr) {
    return { error: "Gagal memeriksa overlap kontrak: " + otherErr.message };
  }

  const overlapping = (otherContracts ?? []).find((other) =>
    dateRangesOverlap(
      contract.start_date,
      proposedEndDate,
      other.start_date,
      other.end_date
    )
  );
  if (overlapping) {
    return {
      error: `Rentang tanggal kontrak bentrok dengan kontrak aktif lain (${overlapping.contract_no}) pada kamar yang sama.`,
    };
  }

  // Validasi tidak ada tagihan dengan tanggal terbit setelah end_date yang diusulkan
  const { data: contractInvoices, error: invErr } = await sb
    .from("invoices")
    .select("id, invoice_no, period, due_date, status, created_at")
    .eq("contract_id", contract.id);

  if (invErr) {
    return { error: "Gagal memeriksa tagihan kontrak: " + invErr.message };
  }

  const conflicts = findConflictingInvoicesAfterEndDate(
    (contractInvoices ?? []) as InvoiceIssueCheckRow[],
    proposedEndDate
  );

  if (conflicts.length > 0) {
    const list = conflicts.map((i) => `${i.invoice_no} (${i.period})`).join(", ");
    return {
      error: `Tidak dapat mengakhiri kontrak pada ${proposedEndDate} karena sudah ada tagihan (${list}) yang terbit setelah tanggal tersebut. Selesaikan atau sesuaikan tagihan tersebut terlebih dahulu.`,
    };
  }

  const todayWib = getTodayWibIso();
  const shouldDeactivateNow = proposedEndDate <= todayWib;
  const nowIso = new Date().toISOString();

  const { error: updateErr } = await sb
    .from("contracts")
    .update({
      end_date: proposedEndDate,
      active: !shouldDeactivateNow,
    })
    .eq("id", contract.id);

  if (updateErr) {
    if (updateErr.code === "23P01" || updateErr.message.includes("no_overlap")) {
      return {
        error:
          "Tanggal kontrak bentrok dengan kontrak lain pada kamar yang sama (Overlap Protection).",
      };
    }
    return { error: "Gagal menyimpan tanggal akhir kontrak: " + updateErr.message };
  }

  if (shouldDeactivateNow) {
    // Expire any unused invitations for this terminated contract
    await sb
      .from("tenant_invitations")
      .update({ expires_at: nowIso })
      .eq("contract_id", contract.id)
      .is("used_at", null);

    // Update room status back to 'kosong' jika tidak ada kontrak aktif lain di kamar ini
    const { count: remainingActive } = await sb
      .from("contracts")
      .select("id", { count: "exact", head: true })
      .eq("room_id", contract.room_id)
      .eq("active", true);

    if ((remainingActive ?? 0) === 0) {
      await sb
        .from("rooms")
        .update({ status: "kosong" })
        .eq("id", contract.room_id);
    }
  }

  revalidatePath("/contracts");
  revalidatePath("/rooms");
  revalidatePath("/dashboard");
  revalidatePath("/invoices");

  return {
    success: true,
    message: shouldDeactivateNow
      ? `Kontrak ${contract.contract_no} diakhiri pada ${proposedEndDate}. Kamar kembali Kosong dan riwayat tagihan tetap tersimpan.`
      : `Tanggal akhir kontrak ${contract.contract_no} ditetapkan pada ${proposedEndDate}. Kontrak tetap aktif hingga tanggal tersebut dan riwayat tagihan tetap tersimpan.`,
  };
}

export async function addContractAddon(
  formData: FormData
): Promise<ContractUpdateResult> {
  const ownerCheck = await requireOwner();
  if ("error" in ownerCheck) {
    return { error: ownerCheck.error };
  }

  const contractId = String(formData.get("contract_id") || "").trim();
  const addonId = String(formData.get("addon_id") || "").trim();
  const activeFrom =
    String(formData.get("active_from") || "").trim() || getTodayWibIso();

  if (!contractId || !addonId) {
    return { error: "Pilih kontrak dan item add-on yang valid." };
  }
  if (!isIsoDateString(activeFrom)) {
    return { error: "Tanggal mulai aktif add-on tidak valid." };
  }

  const sb = supabaseAdmin();

  const [{ data: contract }, { data: addon }] = await Promise.all([
    sb
      .from("contracts")
      .select("id, contract_no, start_date, end_date, active")
      .eq("id", contractId)
      .maybeSingle(),
    sb
      .from("addon_catalog")
      .select("id, name, monthly_price, is_active")
      .eq("id", addonId)
      .maybeSingle(),
  ]);

  if (!contract) {
    return { error: "Kontrak tidak ditemukan." };
  }
  if (!contract.active) {
    return { error: "Add-on hanya dapat ditambahkan pada kontrak yang aktif." };
  }
  if (activeFrom < contract.start_date) {
    return {
      error: `Tanggal mulai aktif add-on tidak boleh lebih awal dari tanggal mulai kontrak (${contract.start_date}).`,
    };
  }
  if (contract.end_date && activeFrom > contract.end_date) {
    return {
      error: `Tanggal mulai aktif add-on tidak boleh melewati tanggal berakhir kontrak (${contract.end_date}).`,
    };
  }
  if (!addon || !addon.is_active) {
    return { error: "Add-on tidak ditemukan atau sedang nonaktif di katalog." };
  }

  const { error: insertErr } = await sb.from("contract_addons").insert({
    contract_id: contract.id,
    addon_id: addon.id,
    price_snapshot: Number(addon.monthly_price),
    active_from: activeFrom,
    active_to: null,
  });

  if (insertErr) {
    if (insertErr.code === "23505") {
      return {
        error: `Add-on "${addon.name}" sudah aktif pada kontrak ini.`,
      };
    }
    if (insertErr.code === "42P01") {
      return {
        error:
          "Tabel contract_addons belum tersedia. Jalankan migrasi supabase/migration_contract_addons.sql terlebih dahulu.",
      };
    }
    return { error: "Gagal menambahkan add-on: " + insertErr.message };
  }

  revalidatePath("/contracts");
  return {
    success: true,
    message: `Add-on "${addon.name}" ditambahkan mulai ${activeFrom} (tagihan yang sudah terbit tidak diubah).`,
  };
}

export async function deactivateContractAddon(
  formData: FormData
): Promise<ContractUpdateResult> {
  const ownerCheck = await requireOwner();
  if ("error" in ownerCheck) {
    return { error: ownerCheck.error };
  }

  const contractAddonId = String(formData.get("contract_addon_id") || "").trim();
  const activeTo =
    String(formData.get("active_to") || "").trim() || getTodayWibIso();

  if (!contractAddonId) {
    return { error: "ID add-on kontrak tidak valid." };
  }
  if (!isIsoDateString(activeTo)) {
    return { error: "Tanggal nonaktif add-on tidak valid." };
  }

  const sb = supabaseAdmin();

  const { data: row, error: fetchErr } = await sb
    .from("contract_addons")
    .select(
      "id, contract_id, active_from, active_to, addon_catalog(name), contracts(id, active, end_date)"
    )
    .eq("id", contractAddonId)
    .maybeSingle();

  if (fetchErr || !row) {
    return { error: "Data add-on kontrak tidak ditemukan." };
  }

  const contractObj = row.contracts as unknown as {
    id: string;
    active: boolean;
    end_date: string | null;
  } | null;
  if (!contractObj?.active) {
    return { error: "Kontrak sudah berakhir." };
  }
  if (row.active_to !== null) {
    return { error: "Add-on ini sudah dinonaktifkan sebelumnya." };
  }
  if (activeTo < row.active_from) {
    return {
      error: `Tanggal nonaktif tidak boleh lebih awal dari tanggal mulai add-on (${row.active_from}).`,
    };
  }
  if (contractObj.end_date && activeTo > contractObj.end_date) {
    return {
      error: `Tanggal nonaktif tidak boleh melewati tanggal berakhir kontrak (${contractObj.end_date}).`,
    };
  }

  const { error: updateErr } = await sb
    .from("contract_addons")
    .update({ active_to: activeTo })
    .eq("id", row.id)
    .is("active_to", null);

  if (updateErr) {
    return { error: "Gagal menonaktifkan add-on: " + updateErr.message };
  }

  const addonName =
    (row.addon_catalog as unknown as { name?: string } | null)?.name ?? "Add-on";

  revalidatePath("/contracts");
  return {
    success: true,
    message: `Add-on "${addonName}" dinonaktifkan per ${activeTo} (tagihan yang sudah terbit tidak diubah).`,
  };
}
