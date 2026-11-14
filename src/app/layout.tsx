import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "KosPay – Sistem Sewa Kos", description: "Penagihan sewa & verifikasi pembayaran kos" };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
