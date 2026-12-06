import nodemailer from "nodemailer";
import { rupiah } from "@/lib/fine";

export interface SendInvitationEmailParams {
  to: string;
  tenantName: string;
  roomCode: string;
  contractNo: string;
  inviteUrl: string;
  expiresAtIso: string;
  monthlyRent: number;
  firstDueDate: string;
}

export type SendEmailResult =
  | { sent: true }
  | { sent: false; reason: string };

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatExpiryWib(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso)) + " WIB";
  } catch {
    return iso;
  }
}

export async function sendTenantInvitationEmail(
  params: SendInvitationEmailParams
): Promise<SendEmailResult> {
  const host = process.env.SMTP_HOST?.trim();
  const portRaw = process.env.SMTP_PORT?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from =
    process.env.SMTP_FROM?.trim() ||
    user ||
    "KosPay <noreply@kospay.local>";

  if (!host) {
    return {
      sent: false,
      reason:
        "Konfigurasi SMTP belum diatur (SMTP_HOST kosong). Kontrak dan token tetap tersimpan.",
    };
  }

  const port = portRaw ? Number(portRaw) : 587;
  const secure =
    process.env.SMTP_SECURE?.trim().toLowerCase() === "true" || port === 465;

  const transporter = nodemailer.createTransport({
    host,
    port: Number.isFinite(port) ? port : 587,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
  });

  const expiryText = formatExpiryWib(params.expiresAtIso);
  const safeName = escapeHtml(params.tenantName);
  const safeRoom = escapeHtml(params.roomCode);
  const safeContract = escapeHtml(params.contractNo);
  const safeUrl = escapeHtml(params.inviteUrl);
  const rentText = rupiah(params.monthlyRent);

  const subject = `Undangan Aktivasi Akun KosPay — Kamar ${params.roomCode}`;

  const text = [
    `Halo ${params.tenantName},`,
    "",
    `Anda telah didaftarkan sebagai penghuni Kamar ${params.roomCode} di KosPay (Kontrak: ${params.contractNo}).`,
    `Tagihan sewa bulan pertama sebesar ${rentText} jatuh tempo pada ${params.firstDueDate}.`,
    "",
    "Silakan buka tautan berikut untuk membuat password dan mengaktifkan akun Portal Penghuni Anda:",
    params.inviteUrl,
    "",
    `Tautan ini berlaku hingga ${expiryText}.`,
    "Jika tautan sudah kedaluwarsa, silakan hubungi pemilik kos untuk mengirim ulang undangan.",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1e293b; line-height: 1.6;">
      <div style="padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background: #ffffff;">
        <h2 style="margin: 0 0 12px; color: #0f766e;">Aktivasi Akun Portal Penghuni KosPay</h2>
        <p style="margin: 0 0 12px;">Halo <strong>${safeName}</strong>,</p>
        <p style="margin: 0 0 16px;">
          Anda telah terdaftar pada <strong>Kamar ${safeRoom}</strong> dengan nomor kontrak
          <code style="background: #f1f5f9; padding: 2px 6px; border-radius: 4px;">${safeContract}</code>.
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; margin-bottom: 20px; font-size: 14px;">
          <div><strong>Tarif Sewa:</strong> ${escapeHtml(rentText)} / bulan</div>
          <div><strong>Jatuh Tempo Tagihan Pertama:</strong> ${escapeHtml(params.firstDueDate)}</div>
        </div>
        <p style="margin: 0 0 18px;">
          Klik tombol di bawah ini untuk membuat password dan mengaktifkan akun Anda:
        </p>
        <div style="margin-bottom: 20px;">
          <a href="${safeUrl}" style="display: inline-block; background: #0d9488; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 20px; border-radius: 10px;">
            Aktivasi Akun Sekarang
          </a>
        </div>
        <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">
          Atau salin tautan ini ke browser Anda:<br />
          <a href="${safeUrl}" style="color: #0f766e; word-break: break-all;">${safeUrl}</a>
        </p>
        <p style="margin: 16px 0 0; font-size: 12px; color: #64748b;">
          Tautan berlaku hingga ${escapeHtml(expiryText)}. Jika tautan kedaluwarsa, hubungi pemilik kos untuk mengirim ulang undangan.
        </p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from,
      to: params.to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (err: any) {
    return {
      sent: false,
      reason:
        err?.message ||
        "Gagal mengirim email melalui server SMTP. Kontrak dan token tetap tersimpan.",
    };
  }
}
