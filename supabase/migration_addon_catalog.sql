-- ========================================================================
-- MIGRASI KOSPAY (TAHAP 4): KATALOG ADD-ON FASILITAS LISTRIK
-- Jalankan script ini di Supabase SQL Editor
-- Script ini idempotent & aman dijalankan berulang kali (tidak merusak data lama)
-- ========================================================================

-- 1. Pastikan fungsi helper is_owner() tersedia untuk kebijakan RLS
CREATE OR REPLACE FUNCTION is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'owner'
  );
$$;

-- 2. Tabel katalog add-on fasilitas listrik (tanpa contract_addons pada tahap ini)
CREATE TABLE IF NOT EXISTS addon_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  monthly_price numeric(12,0) NOT NULL CHECK (monthly_price >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Kolom yang aman ditambahkan jika tabel sudah pernah dibuat versi lama
ALTER TABLE addon_catalog ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE addon_catalog ADD COLUMN IF NOT EXISTS monthly_price numeric(12,0);
ALTER TABLE addon_catalog ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;
ALTER TABLE addon_catalog ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

-- Mencegah duplikat nama yang hanya berbeda huruf besar/kecil (mis. 'AC' vs 'ac')
CREATE UNIQUE INDEX IF NOT EXISTS idx_addon_catalog_name_lower
  ON addon_catalog (lower(trim(name)));

-- 3. Row Level Security (RLS): hanya owner yang dapat membaca & mengelola katalog
ALTER TABLE addon_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_addon_catalog_owner_all ON addon_catalog;
CREATE POLICY p_addon_catalog_owner_all
  ON addon_catalog
  FOR ALL
  TO authenticated
  USING (is_owner())
  WITH CHECK (is_owner());

-- Data API privileges + RLS. RLS tetap membatasi seluruh operasi pada owner.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE addon_catalog TO authenticated;

-- 4. Seed contoh add-on fasilitas listrik (is_active = true)
INSERT INTO addon_catalog (name, monthly_price, is_active)
VALUES
  ('AC', 150000, true),
  ('Kulkas', 50000, true),
  ('Mesin cuci', 75000, true),
  ('Dispenser', 25000, true),
  ('TV', 50000, true),
  ('Rice cooker', 25000, true),
  ('Water heater', 75000, true),
  ('Microwave', 50000, true)
ON CONFLICT (name) DO NOTHING;
