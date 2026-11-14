# KosPay – Sistem Penagihan & Manajemen Sewa Kos
Stack: Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (PostgreSQL, Auth, Storage, RLS).

## Fitur Lengkap
- **Dashboard**: Denah kamar real-time (Lorong A & B), ringkasan okupansi, tagihan belum lunas, antrean verifikasi, dan tiket aktif.
- **Manajemen Kamar**: Tambah kamar baru, ubah tarif bulanan & fasilitas, ubah status kamar (Kosong / Terisi / Pemeliharaan), dan hapus kamar.
- **Kontrak Sewa**: Pendaftaran kontrak sewa baru dengan overlap protection, batas jatuh tempo (maks tgl 28), dan fitur akhiri kontrak.
- **Tagihan & Invoice**: Generate otomatis tagihan bulanan untuk seluruh kontrak aktif, buat invoice manual, tandai lunas tunai/langsung, dan kalkulasi denda otomatis (grace 7 hari, Rp10.000/hari mulai hari ke-8).
- **Verifikasi Pembayaran**: Pratinjau bukti transfer yang diunggah penghuni, cek kecocokan nominal, persetujuan (approve) & penolakan (reject) dengan RPC Supabase.
- **Keluhan & Perawatan (Tiket)**: Form pembuatan tiket keluhan fasilitas (kategori, prioritas), penugasan nama teknisi, biaya perbaikan, dan status penyelesaian.
- **Pusat Notifikasi**: Pengiriman pengingat tagihan manual dan integrasi bot Telegram.
- **Portal Penghuni**: Unggah bukti transfer sewa mandiri dan riwayat tagihan.

## Setup & Demo Data
1. Isi `.env.local` dengan kredensial Supabase Anda.
2. Jalankan `supabase/schema.sql` di Supabase SQL Editor.
3. Jalankan `supabase/seed_demo_data.sql` di Supabase SQL Editor untuk langsung mengisi data simulasi kamar, kontrak, tagihan, dan tiket.
4. Buat bucket Storage privat bernama `receipts`.
5. `npm run dev` → http://localhost:3000
