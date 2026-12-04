import { AppShell } from "@/components/AppShell";

export default function AkunPlaceholderPage() {
  return (
    <AppShell title="Kamar & Akun" showBell={false}>
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-2">
        <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
          Kamar &amp; Akun
        </h2>
        <p className="text-base text-stone-600 dark:text-stone-400">
          Informasi kamar, kontrak, dan tautan Telegram akan diimplementasikan pada Fase 4.
        </p>
      </div>
    </AppShell>
  );
}
