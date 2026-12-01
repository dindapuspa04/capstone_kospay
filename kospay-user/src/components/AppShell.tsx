import Link from "next/link";
import { ArrowLeft, Bell } from "lucide-react";
import { BottomNav } from "./BottomNav";
import { ThemeToggle } from "./ThemeToggle";

interface AppShellProps {
  title?: string;
  backHref?: string;
  showBell?: boolean;
  unreadCount?: number;
  showTabBar?: boolean;
  stickyCta?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  title = "KosPay Penghuni",
  backHref,
  showBell = true,
  unreadCount = 0,
  showTabBar = true,
  stickyCta,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen flex justify-center bg-[#F6F5F2] dark:bg-[#0D1110]">
      <div className="w-full max-w-[430px] min-h-screen flex flex-col bg-[#FAF9F7] dark:bg-[#111513] text-stone-900 dark:text-stone-100 border-x border-stone-200/70 dark:border-stone-800/70 relative">
        <header className="sticky top-0 z-20 h-[56px] px-4 flex items-center justify-between gap-2 bg-[#FAF9F7]/95 dark:bg-[#111513]/95 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800/80">
          <div className="flex items-center gap-2 min-w-0">
            {backHref ? (
              <Link
                href={backHref}
                aria-label="Kembali"
                className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-stone-700 hover:bg-stone-200/60 dark:text-stone-200 dark:hover:bg-stone-800 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </Link>
            ) : null}
            <h1 className="text-lg font-bold tracking-tight text-stone-900 dark:text-stone-100 truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-1 -mr-1.5">
            <ThemeToggle />
            {showBell && (
              <Link
                href="/notifikasi"
                aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
                className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-stone-700 hover:bg-stone-200/60 dark:text-stone-200 dark:hover:bg-stone-800 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <Bell className="w-5 h-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </Link>
            )}
          </div>
        </header>

        <main
          className={`flex-1 px-4 py-4 space-y-4 ${
            showTabBar ? (stickyCta ? "pb-36" : "pb-24") : "pb-6"
          }`}
        >
          {children}
        </main>

        {stickyCta && (
          <div
            className={`fixed left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 py-3 bg-[#FAF9F7]/95 dark:bg-[#111513]/95 backdrop-blur-md border-t border-stone-200/70 dark:border-stone-800/80 z-20 ${
              showTabBar ? "bottom-16" : "bottom-0"
            }`}
          >
            {stickyCta}
          </div>
        )}

        {showTabBar && <BottomNav />}
      </div>
    </div>
  );
}
