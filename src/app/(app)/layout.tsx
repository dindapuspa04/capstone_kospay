import Sidebar from "@/components/Sidebar";
import { supabaseServer } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ClockIcon } from "@/components/Icons";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await sb
    .from("profiles")
    .select("full_name,role")
    .eq("id", user.id)
    .maybeSingle();

  if (me?.role !== "owner") {
    redirect(process.env.PORTAL_URL || "http://localhost:3001");
  }

  const { count } = await sb
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("status", "menunggu");

  async function logout() {
    "use server";
    await supabaseServer().auth.signOut();
    redirect("/login");
  }

  const displayName = me?.full_name || user.email?.split("@")[0] || "Pemilik Kos";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <div className="flex min-h-screen bg-slate-50/80">
      <Sidebar pending={count ?? 0} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Header Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-600/20 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Sistem Operasional Aktif
            </span>
            {(count ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-600/20">
                <ClockIcon className="w-3.5 h-3.5 text-amber-600" />
                {count} pembayaran menunggu verifikasi
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-xs font-black text-white shadow-sm ring-2 ring-emerald-500/20">
                {initials}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-slate-800 leading-tight">
                  {displayName}
                </p>
                <p className="text-[11px] text-slate-400 capitalize">
                  {me?.role === "owner" ? "Pemilik Kos" : "Penghuni"}
                </p>
              </div>
            </div>

            <form action={logout}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-xs hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-all duration-150"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Keluar
              </button>
            </form>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
