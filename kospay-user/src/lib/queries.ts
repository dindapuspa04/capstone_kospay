import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import {
  formatDateTimeWIB,
  formatPeriodLabel,
  formatTanggalWIB,
  getIssueDate,
  getTodayWIB,
  toWIBDateString,
} from "@/lib/date";
import { calculateFineBreakdown, rupiah } from "@/lib/fine";
import type {
  ComplaintSummary,
  ContractInfo,
  DbInvoiceStatus,
  DbPaymentStatus,
  DbTicketStatus,
  InvoiceItemSnapshot,
  InvoiceTimelineStep,
  InvoiceView,
  NotificationItem,
  PaymentAttemptView,
  TicketDetail,
  UiInvoiceStatus,
} from "@/types/portal";

interface RawRoom {
  id: string;
  code: string;
  wing: string;
  floor: number;
  price: number | string;
  status: string;
  facilities: string[] | null;
}

interface RawPayment {
  id: string;
  invoice_id: string;
  amount: number | string;
  transfer_at: string;
  proof_url: string | null;
  status: DbPaymentStatus;
  reviewed_at: string | null;
  note: string | null;
  created_at: string;
}

interface RawInvoice {
  id: string;
  invoice_no: string;
  contract_id: string;
  period: string;
  due_date: string;
  rent: number | string;
  fine: number | string;
  status: DbInvoiceStatus;
  created_at: string;
  contracts: {
    id: string;
    tenant_id: string;
    rooms: { code: string; wing: string } | null;
  };
  payments?: RawPayment[] | null;
  items_snapshot: InvoiceItemSnapshot[] | null;
}

function mapInvoiceRow(
  row: RawInvoice,
  todayWib: string,
  signedUrls: Map<string, string | null> = new Map()
): InvoiceView {
  const rent = Number(row.rent);
  const dbFine = Number(row.fine ?? 0);
  const itemsSnapshot: InvoiceItemSnapshot[] =
    Array.isArray(row.items_snapshot) && row.items_snapshot.length > 0
      ? row.items_snapshot
          .filter((item) => item && item.name && Number.isFinite(Number(item.amount)))
          .map((item) => ({
            kind: item.kind === "addon" ? "addon" : "rent",
            name: item.name,
            amount: Number(item.amount),
          }))
      : [{ kind: "rent", name: "Sewa kamar", amount: rent }];

  const dbStatus = row.status;
  const periodLabel = formatPeriodLabel(row.period);
  const issuedDate = getIssueDate(row.due_date);

  const sortedRawPayments = [...(row.payments ?? [])].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );

  const attempts: PaymentAttemptView[] = sortedRawPayments.map((p) => ({
    id: p.id,
    invoiceId: p.invoice_id,
    amount: Number(p.amount),
    transferAt: p.transfer_at,
    transferDateWib: toWIBDateString(p.transfer_at),
    submittedAtWib: formatDateTimeWIB(p.created_at),
    proofPath: p.proof_url,
    signedProofUrl: signedUrls.get(p.id) ?? null,
    status: p.status,
    reviewedAt: p.reviewed_at,
    note: p.note,
  }));

  const latestAttempt = attempts[0] ?? null;
  const pendingAttempt = attempts.find((a) => a.status === "menunggu") ?? null;

  let uiStatus: UiInvoiceStatus = dbStatus;
  let rejectionReason: string | null = null;

  if (dbStatus === "belum_bayar" && latestAttempt?.status === "ditolak") {
    uiStatus = "ditolak";
    rejectionReason = latestAttempt.note || "Bukti pembayaran tidak valid";
  }

  const fineBreakdown = calculateFineBreakdown(row.due_date, todayWib);

  let effectiveFine = fineBreakdown.fineAmount;
  if (dbStatus === "lunas") {
    effectiveFine = dbFine;
  } else if (dbStatus === "menunggu_verifikasi") {
    effectiveFine = pendingAttempt
      ? Math.max(0, pendingAttempt.amount - rent)
      : dbFine;
  }

  const totalAmount = rent + effectiveFine;
  const showOverdue =
    (uiStatus === "belum_bayar" || uiStatus === "ditolak") &&
    fineBreakdown.isOverdue;
  const showGrace =
    (uiStatus === "belum_bayar" || uiStatus === "ditolak") &&
    fineBreakdown.inGracePeriod;

  const timeline: InvoiceTimelineStep[] = [
    {
      id: `issue-${row.id}`,
      title: "Tagihan terbit",
      timestamp: formatTanggalWIB(issuedDate),
      description: `Tagihan ${row.invoice_no} periode ${periodLabel} sebesar ${rupiah(rent)}.`,
      tone: "neutral",
    },
  ];

  const chronologicalAttempts = [...attempts].reverse();
  for (const att of chronologicalAttempts) {
    timeline.push({
      id: `upload-${att.id}`,
      title: "Bukti transfer diunggah",
      timestamp: att.submittedAtWib,
      description: `Transfer tanggal ${formatTanggalWIB(att.transferDateWib)} sebesar ${rupiah(att.amount)}.`,
      tone: "amber",
    });

    if (att.status === "ditolak") {
      timeline.push({
        id: `reject-${att.id}`,
        title: "Bukti pembayaran ditolak",
        timestamp: att.reviewedAt ? formatDateTimeWIB(att.reviewedAt) : att.submittedAtWib,
        description: att.note
          ? `Alasan pemilik: "${att.note}". Silakan upload ulang foto yang jelas.`
          : "Bukti transfer ditolak. Silakan upload ulang foto yang jelas.",
        tone: "red",
      });
    } else if (att.status === "disetujui") {
      timeline.push({
        id: `approve-${att.id}`,
        title: "Pembayaran disetujui",
        timestamp: att.reviewedAt ? formatDateTimeWIB(att.reviewedAt) : att.submittedAtWib,
        description: `Pembayaran lunas terverifikasi sebesar ${rupiah(att.amount)}.`,
        tone: "green",
      });
    }
  }

  if (dbStatus === "lunas" && attempts.length === 0) {
    timeline.push({
      id: `paid-${row.id}`,
      title: "Pembayaran lunas",
      timestamp: formatDateTimeWIB(row.created_at),
      description: `Tagihan lunas sebesar ${rupiah(totalAmount)}.`,
      tone: "green",
    });
  }

  return {
    id: row.id,
    invoiceNo: row.invoice_no,
    contractId: row.contract_id,
    period: row.period,
    periodLabel,
    issuedDate,
    dueDate: row.due_date,
    rent,
    itemsSnapshot,
    dbFine,
    dbStatus,
    uiStatus,
    effectiveFine,
    totalAmount,
    daysPastDue: showOverdue ? fineBreakdown.daysPastDue : 0,
    isOverdue: showOverdue,
    inGracePeriod: showGrace,
    rejectionReason,
    createdAt: row.created_at,
    roomCode: row.contracts?.rooms?.code ?? null,
    roomWing: row.contracts?.rooms?.wing ?? null,
    attempts,
    timeline,
  };
}

export async function getActiveContract(userId: string): Promise<ContractInfo | null> {
  const sb = supabaseServer();
  const { data } = await sb
    .from("contracts")
    .select(
      "id, contract_no, room_id, tenant_id, start_date, end_date, due_day, monthly_rent, auto_renew, active, rooms(id, code, wing, floor, price, status, facilities)"
    )
    .eq("tenant_id", userId)
    .order("active", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return null;

  const rawRoom = data.rooms as unknown as RawRoom | null;

  return {
    id: data.id,
    contractNo: data.contract_no,
    roomId: data.room_id,
    tenantId: data.tenant_id,
    startDate: data.start_date,
    endDate: data.end_date ?? null,
    dueDay: Number(data.due_day),
    monthlyRent: Number(data.monthly_rent),
    autoRenew: Boolean(data.auto_renew),
    active: Boolean(data.active),
    room: rawRoom
      ? {
          id: rawRoom.id,
          code: rawRoom.code,
          wing: rawRoom.wing,
          floor: Number(rawRoom.floor),
          price: Number(rawRoom.price),
          status: rawRoom.status,
          facilities: rawRoom.facilities ?? [],
        }
      : null,
  };
}

export async function getTenantInvoices(userId: string): Promise<InvoiceView[]> {
  const sb = supabaseServer();
  const todayWib = getTodayWIB();

  const { data, error } = await sb
    .from("invoices")
    .select(
      "id, invoice_no, contract_id, period, due_date, rent, fine, items_snapshot, status, created_at, contracts!inner(id, tenant_id, rooms(code, wing)), payments(id, invoice_id, amount, transfer_at, proof_url, status, reviewed_at, note, created_at)"
    )
    .eq("contracts.tenant_id", userId)
    .order("period", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat tagihan: ${error.message}`);
  }

  return ((data ?? []) as unknown as RawInvoice[]).map((row) =>
    mapInvoiceRow(row, todayWib)
  );
}

export async function getTenantInvoiceDetail(
  userId: string,
  invoiceId: string
): Promise<InvoiceView | null> {
  const sb = supabaseServer();
  const todayWib = getTodayWIB();

  const { data, error } = await sb
    .from("invoices")
    .select(
      "id, invoice_no, contract_id, period, due_date, rent, fine, items_snapshot, status, created_at, contracts!inner(id, tenant_id, rooms(code, wing)), payments(id, invoice_id, amount, transfer_at, proof_url, status, reviewed_at, note, created_at)"
    )
    .eq("id", invoiceId)
    .eq("contracts.tenant_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal memuat detail tagihan: ${error.message}`);
  }

  if (!data) return null;

  const rawInvoice = data as unknown as RawInvoice;
  const signedUrls = new Map<string, string | null>();

  let storageClient: ReturnType<typeof supabaseAdmin> | ReturnType<typeof supabaseServer> = sb;
  try {
    storageClient = supabaseAdmin();
  } catch {
    storageClient = sb;
  }

  for (const payment of rawInvoice.payments ?? []) {
    if (!payment.proof_url) {
      signedUrls.set(payment.id, null);
      continue;
    }
    if (payment.proof_url.startsWith("http://") || payment.proof_url.startsWith("https://")) {
      signedUrls.set(payment.id, payment.proof_url);
      continue;
    }
    const { data: signed } = await storageClient.storage
      .from("receipts")
      .createSignedUrl(payment.proof_url, 600);
    signedUrls.set(payment.id, signed?.signedUrl ?? null);
  }

  return mapInvoiceRow(rawInvoice, todayWib, signedUrls);
}

export async function getLatestTenantComplaint(
  userId: string
): Promise<ComplaintSummary | null> {
  const sb = supabaseServer();
  const { data } = await sb
    .from("tickets")
    .select("id, ticket_no, title, category, priority, status, created_at")
    .eq("reporter_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return null;

  return {
    id: data.id,
    ticketNo: data.ticket_no,
    title: data.title,
    category: data.category ?? null,
    priority: data.priority ?? "sedang",
    status: (data.status ?? "dilaporkan") as DbTicketStatus,
    createdAt: data.created_at,
  };
}

interface RawTicketRow {
  id: string;
  ticket_no: string;
  room_id: string | null;
  category: string | null;
  priority: string | null;
  title: string;
  description: string | null;
  status: DbTicketStatus | null;
  technician: string | null;
  scheduled_at: string | null;
  cost: number | string | null;
  photo_url?: string | null;
  owner_note?: string | null;
  created_at: string;
  rooms: { code: string } | null;
}

const PHOTO_TAG_REGEX = /\n*\[Foto Bukti:\s*([^\]]+)\]\s*$/;

function extractPhotoFallback(
  description: string | null,
  photoUrl?: string | null
): { cleanDescription: string | null; photoPath: string | null } {
  if (photoUrl) {
    return { cleanDescription: description, photoPath: photoUrl };
  }
  if (!description) {
    return { cleanDescription: null, photoPath: null };
  }
  const match = description.match(PHOTO_TAG_REGEX);
  if (!match) {
    return { cleanDescription: description, photoPath: null };
  }
  const stripped = description.replace(PHOTO_TAG_REGEX, "").trim();
  return {
    cleanDescription: stripped || null,
    photoPath: match[1].trim(),
  };
}

export async function getTenantTickets(userId: string): Promise<TicketDetail[]> {
  const sb = supabaseServer();

  let rows: RawTicketRow[] = [];
  const primary = await sb
    .from("tickets")
    .select(
      "id, ticket_no, room_id, category, priority, title, description, status, technician, scheduled_at, cost, photo_url, owner_note, created_at, rooms(code)"
    )
    .eq("reporter_id", userId)
    .order("created_at", { ascending: false });

  if (primary.error) {
    // Fallback jika kolom opsional photo_url / owner_note belum dimigrasi
    if (primary.error.code === "42703" || primary.error.message.includes("column")) {
      const fallback = await sb
        .from("tickets")
        .select(
          "id, ticket_no, room_id, category, priority, title, description, status, technician, scheduled_at, cost, created_at, rooms(code)"
        )
        .eq("reporter_id", userId)
        .order("created_at", { ascending: false });

      if (fallback.error) {
        throw new Error(`Gagal memuat keluhan: ${fallback.error.message}`);
      }
      rows = (fallback.data ?? []) as unknown as RawTicketRow[];
    } else {
      throw new Error(`Gagal memuat keluhan: ${primary.error.message}`);
    }
  } else {
    rows = (primary.data ?? []) as unknown as RawTicketRow[];
  }

  let storageClient: ReturnType<typeof supabaseAdmin> | ReturnType<typeof supabaseServer> = sb;
  try {
    storageClient = supabaseAdmin();
  } catch {
    storageClient = sb;
  }

  const results: TicketDetail[] = [];
  for (const row of rows) {
    const { cleanDescription, photoPath } = extractPhotoFallback(
      row.description,
      row.photo_url
    );

    let signedPhotoUrl: string | null = null;
    if (photoPath) {
      if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) {
        signedPhotoUrl = photoPath;
      } else {
        const { data: signed } = await storageClient.storage
          .from("receipts")
          .createSignedUrl(photoPath, 600);
        signedPhotoUrl = signed?.signedUrl ?? null;
      }
    }

    results.push({
      id: row.id,
      ticketNo: row.ticket_no,
      roomId: row.room_id,
      roomCode: row.rooms?.code ?? null,
      category: row.category ?? null,
      priority: row.priority ?? "sedang",
      title: row.title,
      description: cleanDescription,
      status: (row.status ?? "dilaporkan") as DbTicketStatus,
      technician: row.technician ?? null,
      scheduledAt: row.scheduled_at ?? null,
      cost: Number(row.cost ?? 0),
      ownerNote: row.owner_note ?? null,
      photoPath,
      signedPhotoUrl,
      createdAt: row.created_at,
    });
  }

  return results;
}

interface RawNotificationLog {
  id: number;
  kind: string;
  channel: string | null;
  status: string | null;
  payload: {
    invoice_no?: string;
    invoice_id?: string;
    amount?: number;
    message?: string;
  } | null;
  sent_at: string;
}

interface RawReviewedPayment {
  id: string;
  invoice_id: string;
  amount: number | string;
  status: DbPaymentStatus;
  reviewed_at: string | null;
  note: string | null;
  created_at: string;
  invoices: {
    id: string;
    invoice_no: string;
    period: string;
  };
}

export async function getTenantNotifications(
  userId: string
): Promise<NotificationItem[]> {
  const sb = supabaseServer();

  const [logsRes, paymentsRes] = await Promise.all([
    sb
      .from("notification_logs")
      .select("id, kind, channel, status, payload, sent_at")
      .eq("tenant_id", userId)
      .order("sent_at", { ascending: false })
      .limit(50),
    sb
      .from("payments")
      .select(
        "id, invoice_id, amount, status, reviewed_at, note, created_at, invoices!inner(id, invoice_no, period, contracts!inner(tenant_id))"
      )
      .eq("invoices.contracts.tenant_id", userId)
      .in("status", ["disetujui", "ditolak"])
      .order("reviewed_at", { ascending: false })
      .limit(30),
  ]);

  const items: NotificationItem[] = [];

  for (const log of (logsRes.data ?? []) as RawNotificationLog[]) {
    const lowerKind = log.kind.toLowerCase();
    const tone: NotificationItem["tone"] = lowerKind.includes("tolak")
      ? "red"
      : lowerKind.includes("lunas") || lowerKind.includes("setuju")
      ? "green"
      : lowerKind.includes("tagihan") || lowerKind.includes("ingat")
      ? "amber"
      : "neutral";

    items.push({
      id: `log-${log.id}`,
      kind: log.kind,
      title: log.kind,
      message:
        log.payload?.message ||
        `Notifikasi ${log.kind.toLowerCase()} telah dicatat.`,
      channel: log.channel || "sistem",
      status: log.status || "terkirim",
      tone,
      invoiceNo: log.payload?.invoice_no ?? null,
      invoiceId: log.payload?.invoice_id ?? null,
      amount:
        log.payload?.amount !== undefined ? Number(log.payload.amount) : null,
      timestamp: log.sent_at,
    });
  }

  for (const pay of (paymentsRes.data ?? []) as unknown as RawReviewedPayment[]) {
    const periodLabel = formatPeriodLabel(pay.invoices.period);
    const amountNum = Number(pay.amount);
    const ts = pay.reviewed_at || pay.created_at;

    if (pay.status === "disetujui") {
      items.push({
        id: `pay-${pay.id}`,
        kind: "Verifikasi Pembayaran",
        title: `Pembayaran ${periodLabel} Disetujui`,
        message: `Pembayaran sebesar ${rupiah(amountNum)} untuk tagihan ${pay.invoices.invoice_no} telah diverifikasi lunas oleh pemilik kos.`,
        channel: "sistem",
        status: "disetujui",
        tone: "green",
        invoiceNo: pay.invoices.invoice_no,
        invoiceId: pay.invoices.id,
        amount: amountNum,
        timestamp: ts,
      });
    } else if (pay.status === "ditolak") {
      const reason = pay.note?.trim() || "Bukti pembayaran tidak valid";
      items.push({
        id: `pay-${pay.id}`,
        kind: "Verifikasi Pembayaran",
        title: `Bukti Pembayaran ${periodLabel} Ditolak`,
        message: `Alasan penolakan: "${reason}". Silakan unggah ulang bukti transfer yang jelas untuk tagihan ${pay.invoices.invoice_no}.`,
        channel: "sistem",
        status: "ditolak",
        tone: "red",
        invoiceNo: pay.invoices.invoice_no,
        invoiceId: pay.invoices.id,
        amount: amountNum,
        timestamp: ts,
      });
    }
  }

  items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return items;
}
