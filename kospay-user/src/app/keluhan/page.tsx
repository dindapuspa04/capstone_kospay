import { Calendar, FileImage, Tag, Wrench } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/AppStates";
import { OwnerBlockedView } from "@/components/OwnerBlockedView";
import { ComplaintStatusChip } from "@/components/StatusChip";
import { getTenantAuth } from "@/lib/auth";
import { formatDateTimeWIB } from "@/lib/date";
import { rupiah } from "@/lib/fine";
import { getActiveContract, getTenantTickets } from "@/lib/queries";
import { CreateTicketButton } from "./KeluhanClient";

export const dynamic = "force-dynamic";

export default async function KeluhanPage() {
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

  const [contract, tickets] = await Promise.all([
    getActiveContract(auth.userId),
    getTenantTickets(auth.userId),
  ]);

  return (
    <AppShell title="Keluhan">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
          Keluhan &amp; Perbaikan
        </h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Laporkan kendala fasilitas kamar dan pantau progres penanganannya.
        </p>
      </div>

      <CreateTicketButton roomCode={contract?.room?.code ?? null} />

      {tickets.length === 0 ? (
        <EmptyState
          title="Belum ada keluhan"
          description="Jika ada kendala listrik, air, WiFi, atau fasilitas kamar, buat tiket keluhan baru di atas."
        />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => {
            const hasHandlingInfo =
              Boolean(t.technician) ||
              Boolean(t.scheduledAt) ||
              Boolean(t.ownerNote) ||
              t.cost > 0;

            return (
              <article
                key={t.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-stone-500 dark:text-stone-400">
                      {t.ticketNo}
                      {t.roomCode ? ` · Kamar ${t.roomCode}` : ""}
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-stone-900 dark:text-stone-100 leading-snug">
                      {t.title}
                    </h3>
                  </div>
                  <ComplaintStatusChip status={t.status} />
                </div>

                {t.description && (
                  <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed whitespace-pre-line">
                    {t.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
                  {t.category && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 dark:bg-stone-800 px-2.5 py-1 font-medium text-stone-700 dark:text-stone-300">
                      <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.category}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    {formatDateTimeWIB(t.createdAt)}
                  </span>
                </div>

                {t.signedPhotoUrl && (
                  <div>
                    <a
                      href={t.signedPhotoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#111513] px-3 py-2 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                    >
                      <FileImage className="w-4 h-4" aria-hidden="true" />
                      <span>Lihat Foto Bukti</span>
                    </a>
                  </div>
                )}

                {hasHandlingInfo && (
                  <div className="rounded-xl border border-teal-200/80 dark:border-teal-900/70 bg-teal-50/70 dark:bg-teal-950/30 p-3 space-y-1 text-xs text-teal-950 dark:text-teal-200">
                    <div className="flex items-center gap-1.5 font-bold text-teal-900 dark:text-teal-300">
                      <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Catatan Penanganan Pemilik</span>
                    </div>
                    {t.technician && (
                      <p>
                        Teknisi: <span className="font-semibold">{t.technician}</span>
                      </p>
                    )}
                    {t.scheduledAt && (
                      <p>
                        Jadwal:{" "}
                        <span className="font-semibold">
                          {formatDateTimeWIB(t.scheduledAt)}
                        </span>
                      </p>
                    )}
                    {t.cost > 0 && (
                      <p>
                        Biaya perbaikan:{" "}
                        <span className="font-semibold">{rupiah(t.cost)}</span>
                      </p>
                    )}
                    {t.ownerNote && (
                      <p className="pt-0.5 text-teal-900 dark:text-teal-200">
                        {t.ownerNote}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
