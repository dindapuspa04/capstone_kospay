import { AppShell } from "@/components/AppShell";
import { InvoicesListClient } from "@/components/InvoicesListClient";
import { OwnerBlockedView } from "@/components/OwnerBlockedView";
import { getTenantAuth } from "@/lib/auth";
import { getTenantInvoices } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function TagihanPage() {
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

  const invoices = await getTenantInvoices(auth.userId);

  return (
    <AppShell title="Tagihan">
      <InvoicesListClient invoices={invoices} />
    </AppShell>
  );
}
