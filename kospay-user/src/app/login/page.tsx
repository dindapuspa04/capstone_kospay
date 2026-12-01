"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Home, Loader2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Masukkan alamat email yang valid.");
      return;
    }
    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }

    setIsSubmitting(true);
    try {
      const sb = supabaseBrowser();
      const { error: signInError } = await sb.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInError) {
        setError("Email atau kata sandi salah. Periksa kembali akun Anda.");
        setIsSubmitting(false);
        return;
      }

      const {
        data: { user },
      } = await sb.auth.getUser();

      if (user) {
        const { data: profile } = await sb
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        if (profile?.role === "owner") {
          await sb.auth.signOut();
          setError("Gunakan aplikasi pemilik");
          setIsSubmitting(false);
          return;
        }
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke layanan autentikasi. Coba lagi.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex justify-center bg-[#F6F5F2] dark:bg-[#0D1110]">
      <div className="w-full max-w-[430px] min-h-screen flex flex-col justify-between px-5 py-6 bg-[#FAF9F7] dark:bg-[#111513] text-stone-900 dark:text-stone-100 border-x border-stone-200/70 dark:border-stone-800/70">
        <div className="space-y-6">
          <div className="flex items-start justify-between pt-2">
            <div className="w-12 h-12 rounded-2xl bg-teal-700 dark:bg-teal-600 text-white flex items-center justify-center shadow-sm">
              <Home className="w-6 h-6" aria-hidden="true" />
            </div>
            <ThemeToggle />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              KosPay Penghuni
            </h1>
            <p className="mt-1 text-base text-stone-600 dark:text-stone-400 leading-relaxed">
              Masuk dengan akun penghuni untuk cek tagihan dan kirim bukti transfer sewa kamar.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-3 text-sm font-medium text-rose-800 dark:text-rose-200"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold text-stone-800 dark:text-stone-200"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full min-h-[48px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#171C1A] px-3.5 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-stone-800 dark:text-stone-200"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full min-h-[48px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#171C1A] pl-3.5 pr-12 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] disabled:opacity-70 text-white text-base font-semibold flex items-center justify-center gap-2 transition-all dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    <span>Memeriksa akun...</span>
                  </>
                ) : (
                  <span>Masuk</span>
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="mt-8 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-100/80 dark:bg-[#171C1A] px-4 py-3.5 text-center">
          <p className="text-base text-stone-700 dark:text-stone-300">
            Belum punya akun? Hubungi pemilik kos.
          </p>
        </div>
      </div>
    </div>
  );
}
