-- Migrasi fitur keluhan foto dan tautan Telegram; aman dijalankan berulang kali.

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

DROP POLICY IF EXISTS p_ticket_photos_tenant_insert ON storage.objects;
CREATE POLICY p_ticket_photos_tenant_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = 'tickets'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'tenant'
    )
  );

DROP POLICY IF EXISTS p_ticket_photos_select ON storage.objects;
CREATE POLICY p_ticket_photos_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = 'tickets'
    AND (
      EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid()) AND p.role = 'owner'
      )
      OR (
        (storage.foldername(name))[2] = (SELECT auth.uid())::text
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = (SELECT auth.uid()) AND p.role = 'tenant'
        )
      )
    )
  );
