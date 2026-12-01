import { AppShell } from "@/components/AppShell";
import { OwnerBlockedView } from "@/components/OwnerBlockedView";
import { getTenantAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function UploadProofPlaceholderPage({
  params,
}: {
  params: { id: string };
}) {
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

  return (
    <AppShell
      title="Upload Bukti Bayar"
      backHref={`/tagihan/${params.id}`}
      showBell={false}
    >
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-2">
        <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
          Upload Bukti Pembayaran
        </h2>
        <p className="text-base text-stone-600 dark:text-stone-400">
          Fitur upload bukti transfer end-to-end akan diimplementasikan pada Fase
          3.
        </p>
      </div>
    </AppShell>
  );
}
