"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { activateInvitationAction } from "./actions";

export function InviteForm({
  token,
  email,
}: {
  token: string;
  email: string;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("token", token);
      formData.set("password", password);
      formData.set("confirmPassword", confirmPassword);

      const result = await activateInvitationAction(formData);
      if (result?.error) {
        setError(result.error);
        setIsSubmitting(false);
      }
    } catch (err: any) {
      // redirect() melempar NEXT_REDIRECT saat navigasi berhasil.
      if (err?.digest?.startsWith?.("NEXT_REDIRECT")) {
        return;
      }
      setError(err?.message || "Gagal mengaktifkan akun. Coba lagi.");
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-3 text-sm font-medium text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="invite-email"
          className="block text-sm font-semibold text-stone-800 dark:text-stone-200"
        >
          Email Terdaftar
        </label>
        <input
          id="invite-email"
          type="email"
          value={email}
          readOnly
          aria-readonly="true"
          className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-[#171C1A]/60 px-3.5 text-base text-stone-700 dark:text-stone-300 cursor-not-allowed focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="invite-password"
          className="block text-sm font-semibold text-stone-800 dark:text-stone-200"
        >
          Buat Password
        </label>
        <div className="relative">
          <input
            id="invite-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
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

      <div className="space-y-1.5">
        <label
          htmlFor="invite-confirm-password"
          className="block text-sm font-semibold text-stone-800 dark:text-stone-200"
        >
          Konfirmasi Password
        </label>
        <div className="relative">
          <input
            id="invite-confirm-password"
            name="confirmPassword"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Ulangi password"
            className="w-full min-h-[48px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#171C1A] pl-3.5 pr-12 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            aria-label={
              showConfirm
                ? "Sembunyikan konfirmasi password"
                : "Tampilkan konfirmasi password"
            }
            className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
          >
            {showConfirm ? (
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
              <span>Mengaktifkan akun...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              <span>Aktifkan Akun &amp; Masuk</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
