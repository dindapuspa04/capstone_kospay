"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Login() {
  const r = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const { error } = await supabaseBrowser().auth.signInWithPassword({
      email,
      password: pw,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    r.push("/dashboard");
    r.refresh();
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2 bg-slate-50">
      {/* Left Branding Side */}
      <div className="hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-12 text-white md:flex flex-col justify-between relative overflow-hidden">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-300 text-slate-950 font-black text-xl shadow-lg">
              K
            </div>
            <span className="text-2xl font-black tracking-tight">KosPay</span>
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/30">
              PRO v2.4
            </span>
          </div>
        </div>

        <div className="my-auto max-w-lg">
          <h2 className="text-4xl lg:text-5xl font-black leading-tight tracking-tight">
            Kelola Kos Nyaman,{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-300">
              Pembayaran Tepat Waktu.
            </span>
          </h2>
          <p className="mt-6 text-sm text-slate-300 leading-relaxed">
            Sistem manajemen sewa kos terintegrasi: denah kamar real-time, invoice otomatis dengan denda, verifikasi bukti transfer instan, dan notifikasi pengingat jatuh tempo.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl bg-white/5 p-4 border border-white/10 backdrop-blur-sm">
              <span className="text-emerald-400 font-bold block text-sm">⚡ 100% Otomatis</span>
              <span className="text-slate-400 mt-0.5 block">Invoice & kalkulasi denda berjalan</span>
            </div>
            <div className="rounded-xl bg-white/5 p-4 border border-white/10 backdrop-blur-sm">
              <span className="text-teal-400 font-bold block text-sm">🔒 Cloud Database</span>
              <span className="text-slate-400 mt-0.5 block">Didukung PostgreSQL & Supabase</span>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500">
          © {new Date().getFullYear()} KosPay PRO • Sistem Manajemen Sewa Kos Modern
        </div>

        {/* Glow */}
        <div className="absolute -left-20 -bottom-20 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none"></div>
      </div>

      {/* Right Login Form */}
      <div className="flex flex-col justify-center px-6 py-12 lg:px-12">
        <form
          onSubmit={submit}
          className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-3xl bg-white p-8 shadow-xl border border-slate-100"
        >
          <div>
            <div className="flex items-center gap-2 md:hidden mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white font-black text-sm">
                K
              </div>
              <span className="font-bold text-lg text-slate-900">KosPay</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              Selamat Datang Kembali
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Masuk ke akun Anda untuk mengelola kos
            </p>
          </div>

          {err && (
            <div className="rounded-xl bg-red-50 p-3.5 text-xs font-semibold text-red-700 border border-red-200">
              ⚠️ {err}
            </div>
          )}

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Alamat Email Terdaftar
            </label>
            <input
              className="input mt-1.5"
              type="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Kata Sandi
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                Lupa sandi?
              </Link>
            </div>
            <input
              className="input mt-1.5"
              type="password"
              required
              placeholder="••••••••"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn w-full py-3 shadow-md mt-2 text-sm"
            disabled={busy}
          >
            {busy ? "Memproses..." : "Masuk ke Dashboard →"}
          </button>

          <div className="rounded-xl bg-amber-50 p-3.5 text-xs text-amber-800 border border-amber-200 mt-2">
            💡 <b>Catatan Penghuni:</b> Akun penyewa diterbitkan langsung oleh Pemilik Kos saat kontrak sewa dibuat.
          </div>
        </form>
      </div>
    </div>
  );
}
