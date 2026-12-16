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
1. Salin `.env.example` ke `.env.local` untuk Admin dan `kospay-user/.env.example` ke `kospay-user/.env.local` untuk Portal Penghuni. Isi kedua file dengan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dari proyek yang sama.
   - Admin juga memerlukan `SUPABASE_SERVICE_ROLE_KEY` untuk operasi server-only, `PORTAL_URL=http://localhost:3001`, dan opsional `TELEGRAM_BOT_TOKEN` / `TELEGRAM_WEBHOOK_SECRET`.
   - Email undangan opsional: isi `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, dan `SMTP_FROM`. Tanpa SMTP, UI tetap menyediakan tautan undangan untuk disalin dan dikirim manual.
   - Portal menggunakan `SUPABASE_SERVICE_ROLE_KEY` hanya di server untuk operasi upload terverifikasi; jangan pernah menamai secret sebagai `NEXT_PUBLIC_*`, commit `.env.local`, atau bagikan nilainya.
2. Jalankan `supabase/database_kospay_terbaru.sql` (atau `supabase/schema.sql`), lalu jalankan migrasi tambahan **berurutan**:
   - `supabase/migration_tenant_invitations.sql` (tabel `tenant_invitations` + RLS + penyesuaian `profiles`)
   - `supabase/migration_portal_features.sql` (kolom foto/catatan keluhan & `telegram_link_codes`)
   - `supabase/migration_addon_catalog.sql` (katalog fasilitas add-on)
   - `supabase/migration_contract_addons.sql` (penugasan add-on dan snapshot harga kontrak)
   - `supabase/migration_invoice_breakdown.sql` (snapshot rincian item invoice)
   - `supabase/migration_invoice_scheduler.sql` (fungsi idempotent & jadwal `pg_cron` tagihan otomatis)
   - Terakhir, jalankan `supabase/migration_stage8_rls.sql`. Wajib untuk mengaktifkan kembali RLS pada instalasi all-in-one, memperketat policy instalasi `schema.sql`, dan memasang RPC owner-only untuk pembayaran tunai atomik.
3. *(Opsional)* Jalankan `supabase/isi_data_simulasi.sql` atau `supabase/seed_demo_data.sql` hanya di database demo/disposable; skrip dapat menghapus atau mengisi data contoh.
4. Buat bucket Storage privat bernama `receipts` jika belum tersedia.
5. Jalankan kedua aplikasi dari root repository:
   - Admin App: `npm run dev` → `http://localhost:3000`
   - Portal Penghuni: `npm --prefix kospay-user run dev` → `http://localhost:3001`

## Demo End-to-End

1. Masuk ke Admin di `http://localhost:3000` dengan akun yang `profiles.role`-nya `owner`. Buat kontrak untuk kamar kosong dan isi email penghuni.
2. Jika SMTP berhasil, buka tautan email. Jika tidak, salin tautan undangan yang ditampilkan Admin dan buka di browser. Selesaikan aktivasi akun penghuni.
3. Buka `http://localhost:3001`, masuk sebagai tenant, pastikan halaman portal menampilkan invoice pertama beserta rincian sewa/add-on.
4. Upload bukti transfer dengan tanggal transfer yang valid. Di Admin, tinjau pembayaran: nominal cocok bisa disetujui; nominal tidak cocok harus ditolak dengan alasan.
5. Pastikan hasil verifikasi tercatat di `notification_logs`; jika Telegram tidak tersedia/gagal, pembayaran tetap tersimpan dan UI menyatakan notifikasi tidak terkirim.
6. Di Admin, uji perpanjangan/ubah akhir kontrak. Tanggal yang overlap atau bertentangan dengan invoice yang sudah terbit harus ditolak.
7. Pastikan akun owner yang membuka portal tenant tidak diperlakukan sebagai penghuni; akses Admin untuk tenant dialihkan ke Portal Penghuni.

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

## Demo Manual Scheduler Tagihan (Tahap 7)

`generate_monthly_invoices(date)` menerbitkan invoice untuk kontrak yang tanggal penerbitannya cocok dengan tanggal masuk (invoice pertama) atau `min(due_day, 28)` (invoice berulang). Invoice pertama kontrak baru tetap mengikuti tanggal masuk; jika masuk tanggal 29–31, invoice berulang pertamanya pada tanggal 28 bulan berikutnya. Add-on yang aktif pada periode ditambahkan berdasarkan `price_snapshot` dan disimpan dalam `items_snapshot`.

Untuk demo idempotensi di Supabase SQL Editor:

1. Pilih kontrak aktif untuk pengujian yang belum memiliki invoice pada periode target. Untuk invoice berulang, target tanggal harus sama dengan `min(due_day, 28)` dan periodenya setelah bulan mulai kontrak. Gunakan kontrak uji agar tidak membuat invoice demo pada data penghuni sebenarnya.
2. Jalankan fungsi dua kali dengan **tanggal target yang sama** (contoh tanggal di bawah hanya contoh; sesuaikan dengan kontrak uji):

   ```sql
   SELECT public.generate_monthly_invoices('2026-12-28'::date);
   SELECT public.generate_monthly_invoices('2026-12-28'::date);
   ```

   Hasil pemanggilan pertama adalah jumlah invoice yang baru dibuat; pemanggilan kedua harus menghasilkan `0`.
3. Pastikan hanya ada satu baris untuk pasangan kontrak/periode dan cek snapshot itemnya:

   ```sql
   SELECT contract_id, period,
          count(*) OVER (PARTITION BY contract_id, period) AS invoice_count,
          rent AS principal, items_snapshot
   FROM public.invoices
   WHERE period = '2026-12';
   ```

Fungsi juga dijadwalkan harian melalui `pg_cron` jika extension tersedia. Jika tidak tersedia, pemanggilan manual di atas tetap dapat digunakan untuk demo; jalankan migration breakdown sebelum migration scheduler.
