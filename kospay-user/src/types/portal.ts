export type DbInvoiceStatus = "belum_bayar" | "menunggu_verifikasi" | "lunas";
export type UiInvoiceStatus = DbInvoiceStatus | "ditolak";
export type DbPaymentStatus = "menunggu" | "disetujui" | "ditolak";
export type DbTicketStatus = "dilaporkan" | "diproses" | "selesai";
export type UserRole = "owner" | "tenant";

export interface TenantProfile {
  id: string;
  fullName: string;
  role: UserRole;
  phone: string | null;
  telegramUsername: string | null;
  telegramChatId: number | null;
}

export interface RoomInfo {
  id: string;
  code: string;
  wing: string;
  floor: number;
  price: number;
  status: string;
  facilities: string[];
}

export interface ContractInfo {
  id: string;
  contractNo: string;
  roomId: string;
  tenantId: string;
  startDate: string;
  endDate: string | null;
  dueDay: number;
  monthlyRent: number;
  autoRenew: boolean;
  active: boolean;
  room: RoomInfo | null;
}

export interface PaymentAttemptView {
  id: string;
  invoiceId: string;
  amount: number;
  transferAt: string;
  transferDateWib: string;
  submittedAtWib: string;
  proofPath: string | null;
  signedProofUrl: string | null;
  status: DbPaymentStatus;
  reviewedAt: string | null;
  note: string | null;
}

export interface InvoiceTimelineStep {
  id: string;
  title: string;
  timestamp: string;
  description?: string;
  tone: "neutral" | "amber" | "green" | "red";
}

export interface InvoiceItemSnapshot {
  kind: "rent" | "addon";
  name: string;
  amount: number;
}

export interface InvoiceView {
  id: string;
  invoiceNo: string;
  contractId: string;
  period: string;
  periodLabel: string;
  issuedDate: string;
  dueDate: string;
  rent: number;
  itemsSnapshot: InvoiceItemSnapshot[];
  dbFine: number;
  dbStatus: DbInvoiceStatus;
  uiStatus: UiInvoiceStatus;
  effectiveFine: number;
  totalAmount: number;
  daysPastDue: number;
  isOverdue: boolean;
  inGracePeriod: boolean;
  rejectionReason: string | null;
  createdAt: string;
  roomCode: string | null;
  roomWing: string | null;
  attempts: PaymentAttemptView[];
  timeline: InvoiceTimelineStep[];
}

export interface ComplaintSummary {
  id: string;
  ticketNo: string;
  title: string;
  category: string | null;
  priority: string;
  status: DbTicketStatus;
  createdAt: string;
}

export interface TicketDetail {
  id: string;
  ticketNo: string;
  roomId: string | null;
  roomCode: string | null;
  category: string | null;
  priority: string;
  title: string;
  description: string | null;
  status: DbTicketStatus;
  technician: string | null;
  scheduledAt: string | null;
  cost: number;
  ownerNote: string | null;
  photoPath: string | null;
  signedPhotoUrl: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  message: string;
  channel: string;
  status: string;
  tone: "green" | "red" | "amber" | "neutral";
  invoiceNo: string | null;
  invoiceId: string | null;
  amount: number | null;
  timestamp: string;
}
