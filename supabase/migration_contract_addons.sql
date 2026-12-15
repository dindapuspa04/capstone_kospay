-- ========================================================================
-- MIGRASI KOSPAY (TAHAP 5): PENUGASAN ADD-ON KE KONTRAK (CONTRACT_ADDONS)
-- Jalankan script ini di Supabase SQL Editor setelah migration_addon_catalog.sql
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

-- 2. Tabel contract_addons
CREATE TABLE IF NOT EXISTS contract_addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  addon_id uuid NOT NULL REFERENCES addon_catalog(id) ON DELETE RESTRICT,
  price_snapshot numeric(12,0) NOT NULL CHECK (price_snapshot >= 0),
  active_from date NOT NULL,
  active_to date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contract_addons_valid_dates CHECK (
    active_to IS NULL OR active_to >= active_from
  )
);

-- Indeks untuk query add-on per kontrak
CREATE INDEX IF NOT EXISTS idx_contract_addons_contract_id
  ON contract_addons(contract_id);

-- Hanya boleh ada 1 entri add-on aktif (active_to IS NULL) per kombinasi (contract_id, addon_id)
CREATE UNIQUE INDEX IF NOT EXISTS idx_contract_addons_one_active
  ON contract_addons(contract_id, addon_id)
  WHERE (active_to IS NULL);

-- 3. Row Level Security (RLS): hanya owner yang dapat mengelola contract_addons
ALTER TABLE contract_addons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_contract_addons_owner_all ON contract_addons;
CREATE POLICY p_contract_addons_owner_all
  ON contract_addons
  FOR ALL
  TO authenticated
  USING (is_owner())
  WITH CHECK (is_owner());

ALTER TABLE contract_addons ADD COLUMN IF NOT EXISTS contract_id uuid;
ALTER TABLE contract_addons ADD COLUMN IF NOT EXISTS addon_id uuid;
ALTER TABLE contract_addons ADD COLUMN IF NOT EXISTS price_snapshot numeric(12,0);
ALTER TABLE contract_addons ADD COLUMN IF NOT EXISTS active_from date;
ALTER TABLE contract_addons ADD COLUMN IF NOT EXISTS active_to date;
ALTER TABLE contract_addons ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

-- Data API privileges + RLS. RLS tetap membatasi semua operasi pada owner.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE contract_addons TO authenticated;
