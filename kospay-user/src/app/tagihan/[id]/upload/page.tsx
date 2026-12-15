import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ErrorState } from "@/components/AppStates";
import { OwnerBlockedView } from "@/components/OwnerBlockedView";
import { getTenantAuth } from "@/lib/auth";
import { getTodayWIB } from "@/lib/date";
import { canUploadForInvoice } from "@/lib/payment-upload";
import { getTenantInvoiceDetail } from "@/lib/queries";
import { UploadProofForm } from "./UploadProofForm";

export const dynamic = "force-dynamic";

export default async function UploadProofPage({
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

  const invoice = await getTenantInvoiceDetail(auth.userId, params.id);

  if (!invoice) {
    return (
      <AppShell title="Upload Bukti Bayar" backHref="/tagihan" showBell={false}>
        <ErrorState
          title="Tagihan tidak ditemukan"
          description="Tagihan ini tidak ada atau tidak termasuk dalam akun penghuni Anda."
          actionHref="/tagihan"
          actionLabel="Kembali ke Daftar Tagihan"
        />
      </AppShell>
    );
  }

  if (!canUploadForInvoice(invoice.dbStatus, invoice.attempts)) {
    redirect(`/tagihan/${invoice.id}`);
  }

  const todayWib = getTodayWIB();

  return (
    <AppShell
      title="Upload Bukti Bayar"
      backHref={`/tagihan/${invoice.id}`}
      showBell={false}
    >
      <UploadProofForm
        invoiceId={invoice.id}
        invoiceNo={invoice.invoiceNo}
        periodLabel={invoice.periodLabel}
        roomCode={invoice.roomCode}
        uiStatus={invoice.uiStatus}
        rejectionReason={invoice.rejectionReason}
        issuedDate={invoice.issuedDate}
        dueDate={invoice.dueDate}
        rent={invoice.rent}
        itemsSnapshot={invoice.itemsSnapshot}
        todayWib={todayWib}
      />
    </AppShell>
  );
}
