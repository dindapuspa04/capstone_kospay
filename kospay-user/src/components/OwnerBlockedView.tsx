import { LogOut, ShieldAlert } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";

interface OwnerBlockedViewProps {
  title?: string;
  message?: string;
  email?: string | null;
}

export function OwnerBlockedView({
  title = "Gunakan aplikasi pemilik",
  message = "Akun ini terdaftar sebagai pemilik kos dan tidak dapat mengakses portal penghuni.",
  email,
}: OwnerBlockedViewProps) {
  return (
    <div className="min-h-screen flex justify-center bg-[#F6F5F2] dark:bg-[#0D1110]">
      <div className="w-full max-w-[430px] min-h-screen flex flex-col justify-center px-6 py-8 bg-[#FAF9F7] dark:bg-[#111513] text-stone-900 dark:text-stone-100 border-x border-stone-200/70 dark:border-stone-800/70">
        <div className="rounded-2xl border border-amber-200 dark:border-amber-900/80 bg-white dark:bg-[#171C1A] p-6 space-y-4 text-center shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
              {title}
            </h1>
            <p className="text-base text-stone-600 dark:text-stone-400 leading-relaxed">
              {message}
            </p>
            {email && (
              <p className="text-sm font-medium text-stone-500 dark:text-stone-400">
                Masuk sebagai: {email}
              </p>
            )}
          </div>

          <form action={signOutAction} className="pt-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar dan Ganti Akun</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
