"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessageSquareWarning, Receipt, UserRound } from "lucide-react";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Beranda",
    icon: Home,
    match: (path: string) => path === "/",
  },
  {
    href: "/tagihan",
    label: "Tagihan",
    icon: Receipt,
    match: (path: string) => path.startsWith("/tagihan"),
  },
  {
    href: "/keluhan",
    label: "Keluhan",
    icon: MessageSquareWarning,
    match: (path: string) => path.startsWith("/keluhan"),
  },
  {
    href: "/akun",
    label: "Kamar & Akun",
    icon: UserRound,
    match: (path: string) => path.startsWith("/akun"),
  },
] as const;

export function BottomNav() {
  const pathname = usePathname() || "/";

  return (
    <nav
      aria-label="Navigasi utama penghuni"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] h-16 px-1 grid grid-cols-4 items-center bg-white/95 dark:bg-[#171C1A]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 z-30"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
              isActive
                ? "text-teal-700 dark:text-teal-400 font-semibold"
                : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 font-medium"
            }`}
          >
            <Icon className="w-[21px] h-[21px] shrink-0" aria-hidden="true" />
            <span className="text-[11px] leading-none whitespace-nowrap">
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
