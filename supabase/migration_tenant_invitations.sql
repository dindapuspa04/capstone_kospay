-- ========================================================================
-- MIGRASI KOSPAY: TABEL TENANT_INVITATIONS (INVITATION & AKTIVASI AKUN)
-- Jalankan script ini di Supabase SQL Editor setelah database_kospay_terbaru.sql
-- Script ini idempotent (aman dijalankan berulang kali)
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

-- 2. Tabel tenant_invitations
CREATE TABLE IF NOT EXISTS tenant_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  email text NOT NULL,
  token text UNIQUE NOT NULL CHECK (char_length(token) >= 32),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  used_at timestamptz,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indeks untuk pencarian token & status undangan per kontrak
CREATE INDEX IF NOT EXISTS idx_tenant_invitations_contract_id
  ON tenant_invitations(contract_id);

CREATE INDEX IF NOT EXISTS idx_tenant_invitations_token
  ON tenant_invitations(token);

CREATE INDEX IF NOT EXISTS idx_tenant_invitations_email
  ON tenant_invitations(lower(email));

-- 3. Aktifkan Row Level Security (RLS)
-- Catatan:
-- - Hanya role 'owner' yang dapat mengakses tabel ini melalui client/server session biasa.
-- - Validasi dan konsumsi token pada /invite dilakukan di server menggunakan SUPABASE_SERVICE_ROLE_KEY.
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
