"use client";

import { useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Forgot() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/login`,
    });
    setLoading(false);
    setMsg(
      error ? error.message : "Tautan pemulihan kata sandi telah dikirim ke email Anda."
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <form
        onSubmit={send}
        className="card w-full max-w-md space-y-4 p-8 rounded-3xl shadow-xl border border-slate-100"
      >
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Atur Ulang Kata Sandi
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Masukkan alamat email yang terdaftar pada akun KosPay Anda.
          </p>
        </div>

        {msg && (
          <div
            className={`rounded-xl p-3 text-xs font-semibold ${
              msg.startsWith("Tautan")
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {msg}
          </div>
        )}

        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Alamat Email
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

        <button type="submit" disabled={loading} className="btn w-full py-3 shadow-md">
          {loading ? "Mengirim Tautan..." : "Kirim Tautan Pemulihan →"}
        </button>

        <Link
          href="/login"
          className="block text-center text-xs font-bold text-emerald-600 hover:text-emerald-700 pt-2"
        >
          ‹ Kembali ke Halaman Masuk
        </Link>
      </form>
    </div>
  );
}
