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
  InvoiceTimelineStep,
  InvoiceView,
  PaymentAttemptView,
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
}

function mapInvoiceRow(
  row: RawInvoice,
  todayWib: string,
  signedUrls: Map<string, string | null> = new Map()
): InvoiceView {
  const rent = Number(row.rent);
  const dbFine = Number(row.fine ?? 0);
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
      "id, invoice_no, contract_id, period, due_date, rent, fine, status, created_at, contracts!inner(id, tenant_id, rooms(code, wing)), payments(id, invoice_id, amount, transfer_at, proof_url, status, reviewed_at, note, created_at)"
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
      "id, invoice_no, contract_id, period, due_date, rent, fine, status, created_at, contracts!inner(id, tenant_id, rooms(code, wing)), payments(id, invoice_id, amount, transfer_at, proof_url, status, reviewed_at, note, created_at)"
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

  for (const payment of rawInvoice.payments ?? []) {
    if (!payment.proof_url) {
      signedUrls.set(payment.id, null);
      continue;
    }
    if (payment.proof_url.startsWith("http://") || payment.proof_url.startsWith("https://")) {
      signedUrls.set(payment.id, payment.proof_url);
      continue;
    }
    const { data: signed } = await sb.storage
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
