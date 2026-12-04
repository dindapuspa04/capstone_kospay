import Link from "next/link";
import { AlertTriangle, Home, KeyRound } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { InviteForm } from "./InviteForm";

export const dynamic = "force-dynamic";

interface InvitePageProps {
  searchParams: { token?: string | string[] };
}

interface InvitationValidationResult {
  valid: boolean;
  errorTitle?: string;
  errorMessage?: string;
  email?: string;
  tenantName?: string;
  roomLabel?: string;
  contractNo?: string;
}

async function validateTokenOnServer(
  rawToken: string | undefined
): Promise<InvitationValidationResult> {
  const token = rawToken?.trim() ?? "";
  if (!token || token.length < 32) {
    return {
      valid: false,
      errorTitle: "Tautan Undangan Tidak Valid",
      errorMessage:
        "Token undangan tidak ditemukan atau formatnya tidak valid. Pastikan Anda membuka tautan lengkap dari email undangan, atau hubungi pemilik kos untuk mengirim ulang undangan.",
    };
  }

  let admin: ReturnType<typeof supabaseAdmin>;
  try {
    admin = supabaseAdmin();
  } catch {
    return {
      valid: false,
      errorTitle: "Konfigurasi Server Belum Siap",
      errorMessage:
        "Layanan aktivasi belum dikonfigurasi dengan lengkap. Silakan hubungi pemilik kos atau administrator.",
    };
  }

  const { data: invitation, error } = await admin
    .from("tenant_invitations")
    .select(
      "id, email, expires_at, used_at, contracts(id, contract_no, active, rooms(code, wing), profiles(full_name))"
    )
    .eq("token", token)
    .maybeSingle();

  if (error || !invitation) {
    return {
      valid: false,
      errorTitle: "Undangan Tidak Ditemukan",
      errorMessage:
        "Tautan undangan tidak valid atau sudah diganti dengan undangan yang lebih baru. Silakan hubungi pemilik kos untuk meminta kirim ulang undangan.",
    };
  }

  if (invitation.used_at !== null) {
    return {
      valid: false,
      errorTitle: "Undangan Sudah Digunakan",
      errorMessage:
        "Akun untuk undangan ini sudah pernah diaktivasi sebelumnya. Silakan masuk melalui halaman Login, atau hubungi pemilik kos jika mengalami kendala akses.",
    };
  }

  if (new Date(invitation.expires_at) <= new Date()) {
    return {
      valid: false,
      errorTitle: "Undangan Sudah Kedaluwarsa",
      errorMessage:
        "Masa berlaku tautan aktivasi (7 hari) telah berakhir atau token telah dinonaktifkan. Silakan hubungi pemilik kos untuk meminta kirim ulang undangan baru.",
    };
  }

  const contract = invitation.contracts as unknown as {
    id: string;
    contract_no: string;
    active: boolean;
    rooms: { code: string; wing: string } | null;
    profiles: { full_name: string } | null;
  } | null;

  if (!contract || !contract.active) {
    return {
      valid: false,
      errorTitle: "Kontrak Tidak Aktif",
      errorMessage:
        "Kontrak sewa yang terkait dengan undangan ini sudah tidak aktif. Silakan hubungi pemilik kos untuk konfirmasi.",
    };
  }

  const roomLabel = contract.rooms
    ? `Kamar ${contract.rooms.code} · Lorong ${contract.rooms.wing}`
    : "Kamar KosPay";

  return {
    valid: true,
    email: invitation.email,
    tenantName: contract.profiles?.full_name || "Penghuni",
    roomLabel,
    contractNo: contract.contract_no,
  };
}

export default async function InvitePage({ searchParams }: InvitePageProps) {
  const tokenParam = Array.isArray(searchParams.token)
    ? searchParams.token[0]
    : searchParams.token;

  const validation = await validateTokenOnServer(tokenParam);

  return (
    <div className="min-h-screen flex justify-center bg-[#F6F5F2] dark:bg-[#0D1110]">
      <div className="w-full max-w-[430px] min-h-screen flex flex-col justify-between px-5 py-6 bg-[#FAF9F7] dark:bg-[#111513] text-stone-900 dark:text-stone-100 border-x border-stone-200/70 dark:border-stone-800/70">
        <div className="space-y-6">
          <div className="flex items-start justify-between pt-2">
            <div className="w-12 h-12 rounded-2xl bg-teal-700 dark:bg-teal-600 text-white flex items-center justify-center shadow-sm">
              {validation.valid ? (
                <KeyRound className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Home className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <ThemeToggle />
          </div>

          {validation.valid && validation.email ? (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                  Aktivasi Akun Penghuni
                </h1>
                <p className="mt-1 text-base text-stone-600 dark:text-stone-400 leading-relaxed">
                  Halo {validation.tenantName}, buat password untuk mengaktifkan portal penghuni Anda.
                </p>
              </div>

              <div className="rounded-2xl border border-teal-200/80 dark:border-teal-900/70 bg-teal-50/70 dark:bg-teal-950/30 px-4 py-3 text-sm space-y-0.5">
                <p className="font-semibold text-teal-900 dark:text-teal-200">
                  {validation.roomLabel}
                </p>
                <p className="text-xs font-mono text-teal-800/80 dark:text-teal-300/80">
                  Kontrak: {validation.contractNo}
                </p>
              </div>

              <InviteForm
                token={(tokenParam ?? "").trim()}
                email={validation.email}
              />
            </>
          ) : (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/80 bg-white dark:bg-[#171C1A] p-6 space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
                  {validation.errorTitle}
                </h1>
                <p className="text-base text-stone-600 dark:text-stone-400 leading-relaxed">
                  {validation.errorMessage}
                </p>
              </div>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-semibold inline-flex items-center justify-center transition-colors dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  Kembali ke Halaman Masuk
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="mt-8 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-100/80 dark:bg-[#171C1A] px-4 py-3.5 text-center">
          <p className="text-sm text-stone-700 dark:text-stone-300">
            Butuh bantuan aktivasi? Hubungi pemilik kos Anda.
          </p>
        </div>
      </div>
    </div>
  );
}
