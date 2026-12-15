-- ========================================================================
-- MIGRASI KOSPAY: PENJADWALAN TAGIHAN OTOMATIS & PENGINGAT (PG_CRON)
-- Jalankan script ini di Supabase SQL Editor setelah database_kospay_terbaru.sql
-- Script ini idempotent (aman dijalankan berulang kali)
-- ========================================================================

-- 1. Fungsi idempotent penerbitan tagihan bulanan otomatis (berjalan harian 00:05 WIB)
CREATE OR REPLACE FUNCTION generate_monthly_invoices()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today_wib date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_period char(7) := to_char(v_today_wib, 'YYYY-MM');
  v_today_day int := EXTRACT(DAY FROM v_today_wib)::int;
  v_billing_day int;
  v_invoice_no text;
  v_created_count integer := 0;
  v_row_count integer := 0;
  v_items jsonb;
  v_addon_total numeric(12,0);
  v_principal numeric(12,0);
  v_period_start date;
  v_period_end date;
  v_rec record;
BEGIN
  v_period_start := make_date(EXTRACT(YEAR FROM v_today_wib)::int, EXTRACT(MONTH FROM v_today_wib)::int, 1);
  v_period_end := (v_period_start + interval '1 month - 1 day')::date;

  FOR v_rec IN
    SELECT
      c.id AS contract_id,
      c.due_day,
      c.monthly_rent,
      r.code AS room_code
    FROM contracts c
    JOIN rooms r ON r.id = c.room_id
    WHERE c.active = true
      AND c.start_date <= v_today_wib
      AND (c.end_date IS NULL OR v_today_wib <= c.end_date)
  LOOP
    v_billing_day := LEAST(v_rec.due_day, 28);

    IF v_today_day = v_billing_day
       AND NOT EXISTS (
         SELECT 1
         FROM invoices i
         WHERE i.contract_id = v_rec.contract_id
           AND i.period = v_period
       )
    THEN
      v_invoice_no := 'INV-' || to_char(v_today_wib, 'YYYYMM') || '-' || v_rec.room_code;

      -- Hindari bentrok unique invoice_no jika kamar sempat berpindah penyewa di bulan yang sama
      IF EXISTS (SELECT 1 FROM invoices WHERE invoice_no = v_invoice_no) THEN
        v_invoice_no := v_invoice_no || '-' || upper(substr(replace(v_rec.contract_id::text, '-', ''), 1, 4));
      END IF;

      SELECT COALESCE(SUM(ca.price_snapshot), 0)
      INTO v_addon_total
      FROM contract_addons ca
      WHERE ca.contract_id = v_rec.contract_id
        AND ca.active_from <= v_period_end
        AND (ca.active_to IS NULL OR ca.active_to >= v_period_start);

      v_addon_total := COALESCE(v_addon_total, 0);
      v_principal := v_rec.monthly_rent + v_addon_total;

      SELECT
        jsonb_build_array(jsonb_build_object(
          'kind', 'rent',
          'name', 'Sewa kamar',
          'amount', v_rec.monthly_rent
        )) || COALESCE(
          jsonb_agg(jsonb_build_object(
            'kind', 'addon',
            'name', ac.name,
            'amount', ca.price_snapshot
          ) ORDER BY ac.name) FILTER (WHERE ca.id IS NOT NULL),
          '[]'::jsonb
        )
      INTO v_items
      FROM contract_addons ca
      JOIN addon_catalog ac ON ac.id = ca.addon_id
      WHERE ca.contract_id = v_rec.contract_id
        AND ca.active_from <= v_period_end
        AND (ca.active_to IS NULL OR ca.active_to >= v_period_start);

      INSERT INTO invoices (
        invoice_no,
        contract_id,
        period,
        due_date,
        rent,
        fine,
        status,
        items_snapshot
      )
      VALUES (
        v_invoice_no,
        v_rec.contract_id,
        v_period,
        (v_today_wib + interval '5 days')::date,
        v_principal,
        0,
        'belum_bayar',
        v_items
      )
      ON CONFLICT (contract_id, period) DO NOTHING;

      GET DIAGNOSTICS v_row_count = ROW_COUNT;
      v_created_count := v_created_count + v_row_count;
    END IF;
  END LOOP;

  RETURN v_created_count;
END;
$$;

-- 2. Fungsi helper/cron pencatatan log pengingat H-3 jatuh tempo dan H+1 lewat jatuh tempo
--    Idempotent: hanya mencatat jika belum ada log dengan kind & invoice_id yang sama.
CREATE OR REPLACE FUNCTION log_invoice_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today_wib date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_logged_count integer := 0;
  v_kind text;
  v_channel text;
  v_message text;
  v_total numeric(12,0);
  v_rec record;
BEGIN
  FOR v_rec IN
    SELECT
      i.id AS invoice_id,
      i.invoice_no,
      i.period,
      i.due_date,
      i.rent,
      i.fine,
      c.tenant_id,
      r.code AS room_code,
      p.full_name,
      p.telegram_chat_id
    FROM invoices i
    JOIN contracts c ON c.id = i.contract_id
    JOIN rooms r ON r.id = c.room_id
    JOIN profiles p ON p.id = c.tenant_id
    WHERE i.status = 'belum_bayar'
      AND c.active = true
      AND (
        i.due_date = (v_today_wib + interval '3 days')::date
        OR i.due_date = (v_today_wib - interval '1 day')::date
      )
  LOOP
    IF v_rec.due_date = (v_today_wib + interval '3 days')::date THEN
      v_kind := 'Pengingat H-3 Jatuh Tempo';
      v_message := format(
        'Halo %s, pengingat: tagihan sewa Kamar %s (%s) sebesar Rp %s akan jatuh tempo pada %s.',
        v_rec.full_name,
        v_rec.room_code,
        v_rec.invoice_no,
        to_char(v_rec.rent + v_rec.fine, 'FM999G999G999'),
        to_char(v_rec.due_date, 'DD-MM-YYYY')
      );
    ELSE
      v_kind := 'Pengingat H+1 Lewat Jatuh Tempo';
      v_message := format(
        'Halo %s, tagihan sewa Kamar %s (%s) telah melewati jatuh tempo (%s). Segera bayar dalam masa tenggang 7 hari agar terhindar dari denda.',
        v_rec.full_name,
        v_rec.room_code,
        v_rec.invoice_no,
        to_char(v_rec.due_date, 'DD-MM-YYYY')
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM notification_logs nl
      WHERE nl.tenant_id = v_rec.tenant_id
        AND nl.kind = v_kind
        AND nl.payload->>'invoice_id' = v_rec.invoice_id::text
    ) THEN
      v_channel := CASE WHEN v_rec.telegram_chat_id IS NOT NULL THEN 'telegram' ELSE 'sistem' END;
      v_total := v_rec.rent + v_rec.fine;

      INSERT INTO notification_logs (tenant_id, kind, channel, status, payload)
      VALUES (
        v_rec.tenant_id,
        v_kind,
        v_channel,
        'terjadwal',
        jsonb_build_object(
          'invoice_id', v_rec.invoice_id,
          'invoice_no', v_rec.invoice_no,
          'period', v_rec.period,
          'due_date', v_rec.due_date,
          'amount', v_total,
          'message', v_message
        )
      );

      v_logged_count := v_logged_count + 1;
    END IF;
  END LOOP;

  RETURN v_logged_count;
END;
$$;

-- 3. Registrasi jadwal harian pg_cron (aman jika pg_cron sudah/belum diaktifkan)
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;

  -- Hapus jadwal lama dengan nama yang sama agar idempotent
  BEGIN
    PERFORM cron.unschedule('kospay-generate-monthly-invoices');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  BEGIN
    PERFORM cron.unschedule('kospay-log-invoice-reminders');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  -- 00:05 WIB = 17:05 UTC setiap hari
  PERFORM cron.schedule(
    'kospay-generate-monthly-invoices',
    '5 17 * * *',
    $cmd$SELECT generate_monthly_invoices();$cmd$
  );

  -- 08:00 WIB = 01:00 UTC setiap hari untuk pencatatan pengingat H-3 & H+1
  PERFORM cron.schedule(
    'kospay-log-invoice-reminders',
    '0 1 * * *',
    $cmd$SELECT log_invoice_reminders();$cmd$
  );
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron belum diaktifkan atau tidak tersedia pada environment ini: %', SQLERRM;
END $$;
