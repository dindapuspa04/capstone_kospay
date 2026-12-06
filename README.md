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
1. Salin `.env.example` ke `.env.local` (Admin App) dan `kospay-user/.env.example` ke `kospay-user/.env.local` (Portal Penghuni), lalu isi kredensial Supabase Anda (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
2. Jalankan `supabase/database_kospay_terbaru.sql` (atau `supabase/schema.sql`), lalu jalankan migrasi tambahan:
   - `supabase/migration_tenant_invitations.sql` (tabel `tenant_invitations` + RLS + penyesuaian `profiles`)
   - `supabase/migration_portal_features.sql` (kolom foto/catatan keluhan & `telegram_link_codes`)
   - `supabase/migration_invoice_scheduler.sql` (fungsi & jadwal `pg_cron` tagihan otomatis)
3. *(Opsional)* Jalankan `supabase/isi_data_simulasi.sql` atau `supabase/seed_demo_data.sql` untuk data demo.
4. Buat bucket Storage privat bernama `receipts`.
5. Jalankan kedua aplikasi:
   - Admin App: `npm run dev` → `http://localhost:3000`
   - Portal Penghuni: `npm --prefix kospay-user run dev` → `http://localhost:3001`

## Environment Variables Undangan & Email (Tahap 2)
Konfigurasi di `.env.local` pada root Admin App (`capstone_kospay/.env.local`):
- `PORTAL_URL`: Base URL Portal Penghuni untuk tautan aktivasi `{PORTAL_URL}/invite?token=...` (opsional saat lokal, default fallback: `http://localhost:3001`).
- Provider Email menggunakan **SMTP (`nodemailer`)** — kompatibel dengan Gmail App Password, Brevo, Mailtrap, maupun SMTP relay Resend (`smtp.resend.com`):
  - `SMTP_HOST`: Host server SMTP (contoh: `smtp.gmail.com`)
  - `SMTP_PORT`: Port SMTP (contoh: `587` untuk STARTTLS atau `465` untuk SSL)
  - `SMTP_SECURE`: `true` jika memakai port `465`, selain itu `false`
  - `SMTP_USER`: Username / alamat email pengirim SMTP
  - `SMTP_PASS`: Password / App Password SMTP
  - `SMTP_FROM`: Alamat pengirim yang tampil di email (contoh: `"KosPay <noreply@kospay.id>"`)

> Jika variabel `SMTP_*` belum diatur atau pengiriman gagal, pembuatan kontrak, token `tenant_invitations`, dan tagihan pertama **tetap tersimpan**, UI Admin akan menampilkan peringatan status pengiriman beserta tautan undangan yang dapat disalin manual.
