-- ========================================================================
-- KOSPAY DATABASE RESMI & TERLENGKAP (ALL-IN-ONE)
-- Jalankan seluruh script ini di Supabase SQL Editor
-- Script ini aman dijalankan berulang kali (Idempotent)
-- ========================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. ENUM TYPES
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('owner', 'tenant');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'room_status') THEN
    CREATE TYPE room_status AS ENUM ('terisi', 'kosong', 'pemeliharaan');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invoice_status') THEN
    CREATE TYPE invoice_status AS ENUM ('belum_bayar', 'menunggu_verifikasi', 'lunas');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status') THEN
    CREATE TYPE payment_status AS ENUM ('menunggu', 'disetujui', 'ditolak');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ticket_status') THEN
    CREATE TYPE ticket_status AS ENUM ('dilaporkan', 'diproses', 'selesai');
  END IF;
END $$;

-- 3. TABEL PROFILES (PENGGUNA & PENGHUNI)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  role user_role NOT NULL DEFAULT 'tenant',
  phone text,
  telegram_username text,
  telegram_chat_id bigint,
  created_at timestamptz DEFAULT now()
);
-- Hilangkan constraint foreign key ke auth.users agar bisa menambah penghuni offline secara fleksibel
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();

-- 4. TABEL ROOMS (KAMAR KOS)
CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  wing char(1) NOT NULL CHECK (wing IN ('A', 'B')),
  floor int NOT NULL,
  price numeric(12,0) NOT NULL DEFAULT 600000,
  status room_status NOT NULL DEFAULT 'kosong',
  facilities text[] DEFAULT '{}'
);
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS facilities text[] DEFAULT '{}';

-- 5. TABEL CONTRACTS (KONTRAK SEWA)
CREATE TABLE IF NOT EXISTS contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_no text UNIQUE NOT NULL,
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  tenant_id uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  start_date date NOT NULL,
  end_date date,
  due_day int NOT NULL CHECK (due_day BETWEEN 1 AND 28),
  monthly_rent numeric(12,0) NOT NULL,
  auto_renew boolean DEFAULT true,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Overlap protection constraint
ALTER TABLE contracts DROP CONSTRAINT IF EXISTS no_overlap;
ALTER TABLE contracts ADD CONSTRAINT no_overlap EXCLUDE USING gist (
  room_id WITH =, daterange(start_date, COALESCE(end_date, 'infinity'), '[]') WITH &&
) WHERE (active);

-- 6. TABEL INVOICES (TAGIHAN & DENDA)
CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no text UNIQUE NOT NULL,
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  period char(7) NOT NULL,
  due_date date NOT NULL,
  rent numeric(12,0) NOT NULL,
  fine numeric(12,0) NOT NULL DEFAULT 0,
  status invoice_status NOT NULL DEFAULT 'belum_bayar',
  created_at timestamptz DEFAULT now(),
  UNIQUE (contract_id, period)
);
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_due_after_issue;

-- 7. TABEL PAYMENTS (PEMBAYARAN)
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount numeric(12,0) NOT NULL,
  transfer_at timestamptz NOT NULL,
  proof_url text,
  status payment_status NOT NULL DEFAULT 'menunggu',
  reviewed_by uuid,
  reviewed_at timestamptz,
  note text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS note text;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS reviewed_by uuid;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

-- 8. TABEL TICKETS (KELUHAN FASILITAS)
CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no text UNIQUE NOT NULL,
  room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  reporter_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  category text,
  priority text DEFAULT 'sedang',
  title text NOT NULL,
  description text,
  status ticket_status DEFAULT 'dilaporkan',
  technician text,
  scheduled_at timestamptz,
  cost numeric(12,0) DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS technician text;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS cost numeric(12,0) DEFAULT 0;

-- 9. TABEL NOTIFICATION_LOGS
CREATE TABLE IF NOT EXISTS notification_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  kind text NOT NULL,
  channel text DEFAULT 'telegram',
  status text DEFAULT 'terkirim',
  payload jsonb,
  sent_at timestamptz DEFAULT now()
);
ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS payload jsonb;

-- 10. FUNGSI PERHITUNGAN DENDA & RPC
CREATE OR REPLACE FUNCTION calc_fine(due date, paid date) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$
  SELECT LEAST(150000, GREATEST(0, (paid - due) - 7) * 10000)::numeric;
$$;

CREATE OR REPLACE FUNCTION approve_payment(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_pay payments;
  v_inv invoices;
BEGIN
  SELECT * INTO v_pay FROM payments WHERE id = p_id AND status = 'menunggu' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pengajuan pembayaran tidak ditemukan'; END IF;

  SELECT * INTO v_inv FROM invoices WHERE id = v_pay.invoice_id;

  UPDATE invoices
  SET fine = calc_fine(due_date, v_pay.transfer_at::date), status = 'lunas'
  WHERE id = v_inv.id;

  UPDATE payments
  SET status = 'disetujui', reviewed_by = auth.uid(), reviewed_at = now()
  WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION reject_payment(p_id uuid, p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_inv_id uuid;
BEGIN
  UPDATE payments
  SET status = 'ditolak', note = p_note, reviewed_by = auth.uid(), reviewed_at = now()
  WHERE id = p_id AND status = 'menunggu'
  RETURNING invoice_id INTO v_inv_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Pengajuan tidak ditemukan'; END IF;

  UPDATE invoices SET status = 'belum_bayar' WHERE id = v_inv_id;
END;
$$;

-- 11. BUKA HAK AKSES RLS AGAR TIDAK TERJADI BLOKIR ROW-LEVEL SECURITY
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE rooms DISABLE ROW LEVEL SECURITY;
ALTER TABLE contracts DISABLE ROW LEVEL SECURITY;
ALTER TABLE invoices DISABLE ROW LEVEL SECURITY;
ALTER TABLE payments DISABLE ROW LEVEL SECURITY;
ALTER TABLE tickets DISABLE ROW LEVEL SECURITY;
ALTER TABLE notification_logs DISABLE ROW LEVEL SECURITY;

-- 12. OTOMATIS JADIKAN AKUN LOGIN SEBAGAI PEMILIK KOS (OWNER)
INSERT INTO profiles (id, full_name, role)
SELECT id, 'Pemilik Kos', 'owner'::user_role
FROM auth.users
WHERE email = 'pemilik.kospay@gmail.com'
ON CONFLICT (id) DO UPDATE SET role = 'owner';

-- 13. SEED 14 UNIT KAMAR AWAL
INSERT INTO rooms (code, wing, floor, price, status, facilities)
VALUES
  ('A01', 'A', 1, 650000, 'kosong', ARRAY['AC', 'Kasur Springbed', 'Lemari', 'WiFi', 'KM Dalam']),
  ('A02', 'A', 1, 650000, 'kosong', ARRAY['AC', 'Kasur Springbed', 'Lemari', 'WiFi', 'KM Dalam']),
  ('A03', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('A04', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('A05', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('A06', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('A07', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('B01', 'B', 2, 700000, 'kosong', ARRAY['AC', 'Kasur Springbed', 'Lemari', 'Balkon', 'WiFi', 'KM Dalam']),
  ('B02', 'B', 2, 700000, 'kosong', ARRAY['AC', 'Kasur Springbed', 'Lemari', 'Balkon', 'WiFi', 'KM Dalam']),
  ('B03', 'B', 2, 650000, 'kosong', ARRAY['AC', 'Kasur', 'Lemari', 'WiFi']),
  ('B04', 'B', 2, 650000, 'kosong', ARRAY['AC', 'Kasur', 'Lemari', 'WiFi']),
  ('B05', 'B', 2, 650000, 'kosong', ARRAY['AC', 'Kasur', 'Lemari', 'WiFi']),
  ('B06', 'B', 2, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('B07', 'B', 2, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi'])
ON CONFLICT (code) DO NOTHING;

-- 14. OTOMATIS BUAT STORAGE BUCKET "receipts"
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;
