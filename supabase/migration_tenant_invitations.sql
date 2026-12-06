-- ========================================================================
-- MIGRASI KOSPAY (TAHAP 1): TABEL TENANT_INVITATIONS & ALUR PROFILES
-- Jalankan script ini di Supabase SQL Editor setelah schema.sql / database_kospay_terbaru.sql
-- Script ini idempotent & aman untuk data yang sudah ada (tidak menghapus data lama)
-- ========================================================================

-- 1. Pastikan tabel profiles mendukung pembuatan profil penghuni sebelum aktivasi Auth
--    Saat kontrak dibuat oleh pemilik, profiles dapat dibuat dengan UUID acak terlebih dahulu,
--    lalu saat penghuni aktivasi di /invite, profil ditautkan ke auth.users.id.
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();

-- 2. Pastikan fungsi helper is_owner() tersedia untuk kebijakan RLS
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

-- 3. Tabel tenant_invitations
CREATE TABLE IF NOT EXISTS tenant_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  token text UNIQUE NOT NULL CHECK (char_length(token) >= 32),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  used_at timestamptz,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Pastikan kolom & constraint tetap konsisten jika tabel sudah pernah dibuat sebelumnya
ALTER TABLE tenant_invitations
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '7 days');

-- Indeks untuk pencarian cepat berdasarkan token, kontrak, dan email
CREATE INDEX IF NOT EXISTS idx_tenant_invitations_contract_id
  ON tenant_invitations(contract_id);

CREATE INDEX IF NOT EXISTS idx_tenant_invitations_token
  ON tenant_invitations(token);

CREATE INDEX IF NOT EXISTS idx_tenant_invitations_email
  ON tenant_invitations(lower(email));

-- 4. Kebijakan Row Level Security (RLS) pada tenant_invitations
--    - Hanya role 'owner' yang dapat SELECT/INSERT/UPDATE/DELETE melalui session Admin.
--    - Validasi dan konsumsi token (used_at) di /invite dilakukan server-side via SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE tenant_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_tenant_invitations_owner_select ON tenant_invitations;
CREATE POLICY p_tenant_invitations_owner_select
  ON tenant_invitations
  FOR SELECT
  TO authenticated
  USING (is_owner());

DROP POLICY IF EXISTS p_tenant_invitations_owner_insert ON tenant_invitations;
CREATE POLICY p_tenant_invitations_owner_insert
  ON tenant_invitations
  FOR INSERT
  TO authenticated
  WITH CHECK (is_owner());

DROP POLICY IF EXISTS p_tenant_invitations_owner_update ON tenant_invitations;
CREATE POLICY p_tenant_invitations_owner_update
  ON tenant_invitations
  FOR UPDATE
  TO authenticated
  USING (is_owner())
  WITH CHECK (is_owner());

DROP POLICY IF EXISTS p_tenant_invitations_owner_delete ON tenant_invitations;
CREATE POLICY p_tenant_invitations_owner_delete
  ON tenant_invitations
  FOR DELETE
  TO authenticated
  USING (is_owner());
