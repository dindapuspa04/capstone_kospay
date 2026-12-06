-- ========================================================================
-- MIGRASI KOSPAY: FITUR PORTAL PENGHUNI (KELUHAN FOTO & TELEGRAM LINK)
-- Jalankan script ini di Supabase SQL Editor
-- Script ini idempotent (aman dijalankan berulang kali)
-- ========================================================================

-- 1. Kolom tambahan opsional pada tickets untuk foto bukti keluhan & catatan pemilik
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS photo_url text;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS owner_note text;

-- 2. Pastikan helper is_owner() tersedia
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

-- 3. Tabel kode verifikasi sekali pakai untuk penautan Telegram Bot
CREATE TABLE IF NOT EXISTS telegram_link_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  code text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_telegram_link_codes_tenant_id
  ON telegram_link_codes(tenant_id);

CREATE INDEX IF NOT EXISTS idx_telegram_link_codes_code
  ON telegram_link_codes(code);

ALTER TABLE telegram_link_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_telegram_link_codes_access ON telegram_link_codes;
CREATE POLICY p_telegram_link_codes_access
  ON telegram_link_codes
  FOR ALL
  TO authenticated
  USING (is_owner() OR tenant_id = auth.uid())
  WITH CHECK (is_owner() OR tenant_id = auth.uid());
