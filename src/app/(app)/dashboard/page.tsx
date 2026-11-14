import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { rupiah } from "@/lib/fine";
import {
  BuildingIcon,
  AlertTriangleIcon,
  ReceiptIcon,
  WalletIcon,
  PlusIcon,
  CheckCircleIcon,
  WrenchIcon,
  CalendarIcon,
  SparklesIcon,
} from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();

  const month = new Date().toISOString().slice(0, 7);

  const [
    { data: me },
    { data: rooms },
    { data: inv },
    { data: pend },
    { data: activeTickets },
  ] = await Promise.all([
    user
      ? sb.from("profiles").select("full_name").eq("id", user.id).single()
      : { data: null },
    sb
      .from("rooms")
      .select("code,wing,floor,price,status,facilities,contracts(active,profiles(full_name))")
      .order("code"),
    sb.from("invoices").select("rent,fine,status").eq("period", month),
    sb
      .from("payments")
      .select("id,amount,invoices(invoice_no,contracts(rooms(code),profiles(full_name)))")
      .eq("status", "menunggu"),
    sb
      .from("tickets")
      .select("id,ticket_no,title,status,priority,rooms(code)")
      .neq("status", "selesai")
      .limit(4),
  ]);

  const occ = rooms?.filter((r) => r.status === "terisi").length ?? 0;
  const total = rooms?.length ?? 0;
  const occupancyPct = total > 0 ? Math.round((occ / total) * 100) : 0;

  const sum = (s: string) =>
    (inv ?? [])
      .filter((i) => i.status === s)
      .reduce((a, i) => a + Number(i.rent) + Number(i.fine), 0);

  const stats = [
    {
      label: "Okupansi Kamar",
      value: `${occ} / ${total}`,
      sub: `${occupancyPct}% kamar aktif terisi`,
      icon: <BuildingIcon className="w-5 h-5 text-indigo-600" />,
      iconBg: "bg-indigo-50 border-indigo-100 ring-1 ring-indigo-500/10",
      topBorder: "border-t-indigo-500",
      badge: `${total - occ} Kamar Kosong`,
      badgeColor: "bg-indigo-50 text-indigo-700 ring-indigo-500/20",
    },
    {
      label: "Tagihan Belum Lunas",
      value: rupiah(sum("belum_bayar")),
      sub: `Periode bulan ${month}`,
      icon: <AlertTriangleIcon className="w-5 h-5 text-amber-600" />,
      iconBg: "bg-amber-50 border-amber-100 ring-1 ring-amber-500/10",
      topBorder: "border-t-amber-500",
      badge: "Perlu Ditagih",
      badgeColor: "bg-amber-50 text-amber-700 ring-amber-500/20",
    },
    {
      label: "Menunggu Verifikasi",
      value: `${pend?.length ?? 0} Bukti`,
      sub: "Perlu konfirmasi transfer",
      icon: <ReceiptIcon className="w-5 h-5 text-sky-600" />,
      iconBg: "bg-sky-50 border-sky-100 ring-1 ring-sky-500/10",
      topBorder: "border-t-sky-500",
      badge: (pend?.length ?? 0) > 0 ? "Tinjau Sekarang" : "Selesai",
      badgeColor: (pend?.length ?? 0) > 0 ? "bg-sky-50 text-sky-700 ring-sky-500/20" : "bg-slate-50 text-slate-600",
    },
    {
      label: "Pemasukan Terverifikasi",
      value: rupiah(sum("lunas")),
      sub: "Total sewa lunas bulan ini",
      icon: <WalletIcon className="w-5 h-5 text-emerald-600" />,
      iconBg: "bg-emerald-50 border-emerald-100 ring-1 ring-emerald-500/10",
      topBorder: "border-t-emerald-500",
      badge: "Lunas",
      badgeColor: "bg-emerald-50 text-emerald-700 ring-emerald-500/20",
    },
  ];

  const displayName = me?.full_name || "Pemilik Kos";
  const todayFormatted = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-8">
      {/* Welcome Banner - Rich, Vibrant Emerald to Slate Gradient */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 p-8 text-white shadow-xl shadow-emerald-950/10 relative overflow-hidden border border-emerald-500/20">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-200 backdrop-blur-md border border-white/10">
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>{todayFormatted}</span>
            </div>
            <h1 className="text-3xl font-black tracking-tight lg:text-4xl text-white">
              Selamat Datang, {displayName}
            </h1>
            <p className="text-sm text-emerald-100/90 max-w-xl font-normal leading-relaxed">
              Kelola kamar, pantau bukti transfer sewa, dan terbitkan invoice kos dengan sistem otomatis real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/contracts"
              className="inline-flex items-center gap-2 rounded-xl bg-white text-slate-900 px-4 py-2.5 text-xs font-extrabold shadow-md hover:bg-slate-50 active:scale-95 transition-all"
            >
              <PlusIcon className="w-4 h-4 text-emerald-600" />
              Buat Kontrak
            </Link>
            <Link
              href="/invoices"
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md hover:bg-white/25 active:scale-95 transition-all border border-white/20"
            >
              <ReceiptIcon className="w-4 h-4" />
              Tagihan Bulan Ini
            </Link>
            <Link
              href="/rooms"
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md hover:bg-white/25 active:scale-95 transition-all border border-white/20"
            >
              <PlusIcon className="w-4 h-4" />
              Tambah Kamar
            </Link>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute -right-16 -bottom-16 h-60 w-60 rounded-full bg-teal-400/20 blur-3xl pointer-events-none"></div>
      </div>

      {/* KPI Stats Grid - Top Accent Border & Higher Contrast */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className={`card flex flex-col justify-between border-t-4 ${s.topBorder} hover:-translate-y-1 hover:shadow-md transition-all duration-200`}
          >
            <div>
              <div className="flex items-center justify-between">
                <div className={`p-2.5 rounded-2xl border ${s.iconBg}`}>
                  {s.icon}
                </div>
                <span className={`badge ring-1 ${s.badgeColor}`}>
                  {s.badge}
                </span>
              </div>
              <h3 className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">
                {s.label}
              </h3>
              <p className="mt-1 text-3xl font-black text-slate-900 tracking-tight">
                {s.value}
              </p>
            </div>
            <p className="mt-3 text-xs text-slate-500 border-t border-slate-100 pt-3">
              {s.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Peta Denah Kamar Real-time */}
      <section className="card p-7">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <BuildingIcon className="w-5 h-5 text-emerald-600" />
              Peta Denah Kamar Kos Real-time
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau ketersediaan kamar, penghuni aktif, dan tarif sewa
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-emerald-700">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>{" "}
              Terisi ({occ})
            </span>
            <span className="flex items-center gap-1.5 text-slate-500">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300"></span> Kosong ({total - occ})
            </span>
            <span className="flex items-center gap-1.5 text-amber-600">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400"></span> Pemeliharaan
            </span>
          </div>
        </div>

        {["A", "B"].map((w) => (
          <div key={w} className="mb-6 last:mb-0">
            <div className="mb-3.5 flex items-center gap-2.5">
              <span className="rounded-xl bg-gradient-to-r from-slate-900 to-slate-800 px-3 py-1 text-xs font-black text-white shadow-sm ring-1 ring-white/10">
                LORONG {w}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                Lantai {w === "A" ? "1 (Utama)" : "2 (Atas)"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 md:grid-cols-7">
              {rooms
                ?.filter((r) => r.wing === w)
                .map((r: any) => {
                  const activeContract = r.contracts?.find((c: any) => c.active);
                  const tenantName = activeContract?.profiles?.full_name;
                  const isFilled = r.status === "terisi";
                  const isMaintenance = r.status === "pemeliharaan";

                  return (
                    <div
                      key={r.code}
                      className={`group relative rounded-2xl p-4 border-2 transition-all duration-200 flex flex-col justify-between min-h-[120px] ${
                        isFilled
                          ? "bg-gradient-to-b from-emerald-50/90 to-emerald-50/20 border-emerald-300 shadow-sm"
                          : isMaintenance
                          ? "bg-amber-50/60 border-amber-300 shadow-sm"
                          : "bg-white border-slate-200/90 hover:border-emerald-400 hover:shadow-md hover:-translate-y-0.5"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-base font-black text-slate-900 tracking-tight">
                          {r.code}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isFilled
                              ? "bg-emerald-100/80 text-emerald-800 ring-1 ring-emerald-600/30"
                              : isMaintenance
                              ? "bg-amber-100/80 text-amber-800 ring-1 ring-amber-600/30"
                              : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isFilled
                                ? "bg-emerald-600"
                                : isMaintenance
                                ? "bg-amber-600"
                                : "bg-emerald-500"
                            }`}
                          ></span>
                          {isFilled ? "Terisi" : isMaintenance ? "Renov" : "Siap"}
                        </span>
                      </div>

                      <div className="my-2">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {tenantName ?? (
                            <span className="text-slate-500 font-medium">
                              Siap Huni
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-extrabold text-emerald-600 mt-0.5">
                          {rupiah(r.price)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t border-slate-200/60">
                        <span className="font-medium">Lt {r.floor}</span>
                        <span className="capitalize font-semibold text-slate-600">
                          {r.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        ))}
      </section>

      {/* Grid: Antrean Verifikasi & Tiket Aktif */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Antrean Verifikasi Pembayaran */}
        <section className="card flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <ReceiptIcon className="w-5 h-5 text-sky-600" />
                  Verifikasi Pembayaran Sewa
                </h2>
                <p className="text-xs text-slate-500">Antrean bukti transfer penghuni</p>
              </div>
              <Link
                href="/payments"
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700"
              >
                Lihat Semua →
              </Link>
            </div>

            {pend?.length ? (
              <div className="divide-y divide-slate-100 text-sm">
                {pend.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between py-3">
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-800">
                        {p.invoices?.contracts?.profiles?.full_name}
                      </p>
                      <p className="text-xs text-slate-400">
                        Kamar {p.invoices?.contracts?.rooms?.code} • {p.invoices?.invoice_no}
                      </p>
                    </div>
                    <span className="font-bold text-emerald-600 text-base">
                      {rupiah(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400 flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <CheckCircleIcon className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">Semua Pembayaran Bersih</p>
                <p className="text-xs text-slate-400 mt-1">Tidak ada bukti transfer yang menunggu verifikasi saat ini.</p>
              </div>
            )}
          </div>
        </section>

        {/* Tiket Keluhan Terkini */}
        <section className="card flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <WrenchIcon className="w-5 h-5 text-amber-600" />
                  Keluhan & Perawatan Aset
                </h2>
                <p className="text-xs text-slate-500">Laporan fasilitas yang sedang ditangani</p>
              </div>
              <Link
                href="/tickets"
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700"
              >
                Kelola Tiket →
              </Link>
            </div>

            {activeTickets?.length ? (
              <div className="divide-y divide-slate-100 text-sm">
                {activeTickets.map((t: any) => (
                  <div key={t.id} className="flex items-center justify-between py-3">
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-800">{t.title}</p>
                      <p className="text-xs text-slate-400">
                        {t.ticket_no} • {t.rooms?.code ? `Kamar ${t.rooms.code}` : "Fasilitas Umum"}
                      </p>
                    </div>
                    <span
                      className={`badge ring-1 ${t.status === "diproses"
                        ? "bg-sky-50 text-sky-700 ring-sky-600/20"
                        : "bg-amber-50 text-amber-700 ring-amber-600/20"
                        }`}
                    >
                      {t.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400 flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mb-3">
                  <SparklesIcon className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">Fasilitas Berfungsi Optimal</p>
                <p className="text-xs text-slate-400 mt-1">Tidak ada tiket keluhan aktif yang belum terselesaikan.</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
