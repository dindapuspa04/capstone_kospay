-- LANGKAH 1: Jalankan query ini terlebih dahulu di Supabase SQL Editor
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_due_after_issue;

ALTER TABLE rooms ADD COLUMN IF NOT EXISTS facilities text[] DEFAULT '{}';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS technician text;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS cost numeric(12,0) DEFAULT 0;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS note text;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS reviewed_by uuid;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS payload jsonb;
