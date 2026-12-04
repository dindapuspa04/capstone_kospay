"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Send,
  Unlink,
} from "lucide-react";
import { formatDateTimeWIB } from "@/lib/date";
import { supabaseBrowser } from "@/lib/supabase/client";
import {
  generateTelegramLinkCodeAction,
  unlinkTelegramAction,
} from "./actions";

export function ChangePasswordCard() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 8) {
      setError("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setLoading(true);
    try {
      const sb = supabaseBrowser();
      const { error: updateErr } = await sb.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        setError(updateErr.message || "Gagal memperbarui password.");
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Password akun berhasil diperbarui.");
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat mengubah password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-4">
      <div className="flex items-center gap-2">
        <KeyRound
          className="w-4 h-4 text-teal-700 dark:text-teal-400"
          aria-hidden="true"
        />
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
          Ubah Password
        </h3>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-sm font-medium text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 text-sm font-medium text-emerald-800 dark:text-emerald-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1">
          <label
            htmlFor="new-password"
            className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
          >
            Password Baru
          </label>
          <div className="relative">
            <input
              id="new-password"
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] pl-3.5 pr-11 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? "Sembunyikan password baru" : "Tampilkan password baru"}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-500 dark:text-stone-400"
            >
              {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="confirm-new-password"
            className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
          >
            Konfirmasi Password Baru
          </label>
          <div className="relative">
            <input
              id="confirm-new-password"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] pl-3.5 pr-11 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={
                showConfirm
                  ? "Sembunyikan konfirmasi password"
                  : "Tampilkan konfirmasi password"
              }
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-500 dark:text-stone-400"
            >
              {showConfirm ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Menyimpan password...</span>
            </>
          ) : (
            <span>Simpan Password Baru</span>
          )}
        </button>
      </form>
    </section>
  );
}

export function TelegramLinkCard({
  isConnected,
  telegramUsername,
  initialActiveCode,
  initialExpiresAt,
  botUsername,
}: {
  isConnected: boolean;
  telegramUsername: string | null;
  initialActiveCode: string | null;
  initialExpiresAt: string | null;
  botUsername: string | null;
}) {
  const router = useRouter();
  const [code, setCode] = useState<string | null>(initialActiveCode);
  const [expiresAt, setExpiresAt] = useState<string | null>(initialExpiresAt);
  const [loading, setLoading] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerateCode() {
    setError(null);
    setLoading(true);
    try {
      const res = await generateTelegramLinkCodeAction();
      if (res.error) {
        setError(res.error);
        return;
      }
      setCode(res.code ?? null);
      setExpiresAt(res.expiresAt ?? null);
    } catch (err: any) {
      setError(err?.message || "Gagal membuat kode verifikasi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUnlink() {
    setError(null);
    setUnlinking(true);
    try {
      const res = await unlinkTelegramAction();
      if (res.error) {
        setError(res.error);
        return;
      }
      setCode(null);
      setExpiresAt(null);
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Gagal memutuskan tautan Telegram.");
    } finally {
      setUnlinking(false);
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171C1A] p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Send
            className="w-4 h-4 text-teal-700 dark:text-teal-400"
            aria-hidden="true"
          />
          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
            Notifikasi Telegram Bot
          </h3>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isConnected
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80"
              : "bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700"
          }`}
        >
          {isConnected ? "Terhubung" : "Belum Terhubung"}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-sm font-medium text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {isConnected ? (
        <div className="space-y-3">
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
            Akun Telegram Anda sudah terhubung
            {telegramUsername ? ` (@${telegramUsername})` : ""}. Pengingat
            tagihan dan status pembayaran akan dikirim otomatis ke Telegram.
          </p>
          <button
            type="button"
            onClick={handleUnlink}
            disabled={unlinking}
            className="w-full min-h-[44px] rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-800 dark:text-rose-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {unlinking ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Unlink className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Putuskan Tautan Telegram</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
            Hubungkan Telegram agar Anda mendapat notifikasi instan setiap ada
            tagihan baru atau hasil verifikasi pembayaran.
          </p>

          {!code ? (
            <button
              type="button"
              onClick={handleGenerateCode}
              disabled={loading}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Membuat kode...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Hubungkan Telegram</span>
                </>
              )}
            </button>
          ) : (
            <div className="rounded-xl border border-teal-200 dark:border-teal-900/70 bg-teal-50/70 dark:bg-teal-950/30 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    Kode Verifikasi (Sekali Pakai)
                  </p>
                  <p className="text-xl font-mono font-bold tracking-wider text-teal-950 dark:text-teal-100 mt-0.5">
                    {code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(`/start ${code}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 dark:border-teal-800 bg-white dark:bg-[#111513] px-3 py-2 text-xs font-semibold text-teal-800 dark:text-teal-200"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copied ? "Tersalin!" : "Salin"}</span>
                </button>
              </div>

              {expiresAt && (
                <p className="text-xs text-teal-900/80 dark:text-teal-300/80">
                  Berlaku 10 menit hingga {formatDateTimeWIB(expiresAt)}.
                </p>
              )}

              <ol className="list-decimal list-inside space-y-1 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                <li>
                  Buka Bot Telegram KosPay
                  {botUsername ? ` (@${botUsername})` : ""}.
                </li>
                <li>
                  Kirim pesan{" "}
                  <code className="px-1.5 py-0.5 rounded bg-white dark:bg-stone-900 font-mono font-semibold">
                    /start {code}
                  </code>{" "}
                  atau langsung kirim{" "}
                  <code className="px-1.5 py-0.5 rounded bg-white dark:bg-stone-900 font-mono font-semibold">
                    {code}
                  </code>
                  .
                </li>
                <li>
                  Setelah bot membalas konfirmasi tertaut, muat ulang halaman
                  ini.
                </li>
              </ol>

              <div className="flex flex-wrap gap-2 pt-1">
                {botUsername && (
                  <a
                    href={`https://t.me/${botUsername}?start=${encodeURIComponent(
                      code
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 px-3 dark:bg-teal-600"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buka Bot Telegram</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => router.refresh()}
                  className="flex-1 min-h-[40px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] text-xs font-semibold text-stone-700 dark:text-stone-200 inline-flex items-center justify-center gap-1.5 px-3"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cek Status</span>
                </button>
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  disabled={loading}
                  className="min-h-[40px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#111513] text-xs font-semibold text-stone-700 dark:text-stone-200 px-3"
                >
                  {loading ? "..." : "Kode Baru"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
