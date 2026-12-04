import { DoorClosed, LogOut, UserRound } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { AppShell } from "@/components/AppShell";
import { OwnerBlockedView } from "@/components/OwnerBlockedView";
import { getTenantAuth } from "@/lib/auth";
import { formatTanggalWIB } from "@/lib/date";
import { rupiah } from "@/lib/fine";
import { getActiveContract } from "@/lib/queries";
import { supabaseServer } from "@/lib/supabase/server";
import { ChangePasswordCard, TelegramLinkCard } from "./AccountActionsClient";

export const dynamic = "force-dynamic";

export default async function AkunPage() {
  const auth = await getTenantAuth();

  if (auth.status === "forbidden_owner") {
    return <OwnerBlockedView email={auth.email} />;
  }

  if (auth.status === "missing_profile") {
    return (
      <OwnerBlockedView
        title="Profil Penghuni Belum Terhubung"
        message="Akun Anda belum terhubung dengan data penghuni di KosPay. Hubungi pemilik kos untuk mengaktifkan akun."
        email={auth.email}
      />
    );
  }

  const sb = supabaseServer();
  const [contract, activeCodeRes] = await Promise.all([
    getActiveContract(auth.userId),
    sb
      .from("telegram_link_codes")
      .select("code, expires_at")
      .eq("tenant_id", auth.userId)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then((res) => (res.error ? null : res.data)),
  ]);

  const botUsername =
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") ||
    null;

  return (
    <AppShell title="Kamar & Akun" showBell={false}>
      {/* Informasi Profil Penghuni */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-3.5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            <UserRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100 truncate">
              {auth.profile.fullName}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 truncate">
              {auth.email ?? "-"}
            </p>
          </div>
        </div>

        <div className="border-t border-stone-200/80 dark:border-stone-800 pt-3 space-y-2 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-stone-600 dark:text-stone-400">Nama Lengkap</span>
            <span className="font-semibold text-stone-900 dark:text-stone-100 text-right">
              {auth.profile.fullName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-stone-600 dark:text-stone-400">Email</span>
            <span className="font-semibold text-stone-900 dark:text-stone-100 text-right truncate">
              {auth.email ?? "-"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-stone-600 dark:text-stone-400">Nomor HP</span>
            <span className="font-semibold text-stone-900 dark:text-stone-100 text-right">
              {auth.profile.phone || "-"}
            </span>
          </div>
        </div>
      </section>

      {/* Informasi Kamar & Kontrak Aktif */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <DoorClosed
            className="w-4 h-4 text-teal-700 dark:text-teal-400"
            aria-hidden="true"
          />
          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
            Kamar &amp; Kontrak Sewa
          </h3>
        </div>

        {contract ? (
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-stone-600 dark:text-stone-400">Unit Kamar</span>
              <span className="font-bold text-stone-900 dark:text-stone-100">
                {contract.room
                  ? `Kamar ${contract.room.code} · Lorong ${contract.room.wing} (Lt ${contract.room.floor})`
                  : "-"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-stone-600 dark:text-stone-400">No. Kontrak</span>
              <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                {contract.contractNo}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-stone-600 dark:text-stone-400">Periode Kontrak</span>
              <span className="font-semibold text-stone-900 dark:text-stone-100 text-right">
                {formatTanggalWIB(contract.startDate)} –{" "}
                {contract.endDate
                  ? formatTanggalWIB(contract.endDate)
                  : "Terbuka (Bulanan)"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-stone-600 dark:text-stone-400">Tarif Bulanan</span>
              <span className="font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                {rupiah(contract.monthlyRent)} / bulan
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-stone-600 dark:text-stone-400">Jatuh Tempo</span>
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                Tiap tanggal {contract.dueDay}
              </span>
            </div>
            {contract.room?.facilities && contract.room.facilities.length > 0 && (
              <div className="pt-2 border-t border-stone-200/80 dark:border-stone-800">
                <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
                  Fasilitas Kamar
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {contract.room.facilities.map((fac) => (
                    <span
                      key={fac}
                      className="rounded-lg bg-stone-100 dark:bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-700 dark:text-stone-300"
                    >
                      {fac}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Belum ada kontrak kamar aktif yang terhubung dengan akun ini.
          </p>
        )}
      </section>

      {/* Penautan Telegram Bot */}
      <TelegramLinkCard
        isConnected={auth.profile.telegramChatId !== null}
        telegramUsername={auth.profile.telegramUsername}
        initialActiveCode={activeCodeRes?.code ?? null}
        initialExpiresAt={activeCodeRes?.expires_at ?? null}
        botUsername={botUsername}
      />

      {/* Ubah Password */}
      <ChangePasswordCard />

      {/* Tombol Logout */}
      <form action={signOutAction} className="pt-1">
        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-800 dark:text-rose-200 text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Keluar dari Akun</span>
        </button>
      </form>
    </AppShell>
  );
}
