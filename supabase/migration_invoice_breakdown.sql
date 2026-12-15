-- ========================================================================
-- MIGRASI KOSPAY (TAHAP 6): SNAPSHOT BREAKDOWN TAGIHAN
-- Jalankan script ini di Supabase SQL Editor
-- Idempotent dan aman dijalankan berulang kali
-- ========================================================================

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS items_snapshot jsonb;

-- Backfill invoice lama agar detail portal tetap memiliki satu item sewa.
UPDATE invoices
SET items_snapshot = jsonb_build_array(
  jsonb_build_object(
    'kind', 'rent',
    'name', 'Sewa kamar',
    'amount', rent
  )
)
WHERE items_snapshot IS NULL;

ALTER TABLE invoices
  ALTER COLUMN items_snapshot SET DEFAULT '[]'::jsonb;

COMMENT ON COLUMN invoices.items_snapshot IS
  'Snapshot stabil rincian pokok invoice: sewa kamar dan add-on beserta nominal saat tagihan diterbitkan.';
