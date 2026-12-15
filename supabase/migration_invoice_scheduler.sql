-- ========================================================================
-- MIGRASI KOSPAY: PENJADWALAN TAGIHAN OTOMATIS & PENGINGAT (PG_CRON)
-- Jalankan script ini di Supabase SQL Editor setelah database_kospay_terbaru.sql
-- Script ini idempotent (aman dijalankan berulang kali)
-- ========================================================================

-- 1. Pastikan pasangan kontrak/periode unik agar retry tidak pernah membuat duplikat.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    WHERE c.conrelid = 'public.invoices'::regclass
      AND c.contype = 'u'
      AND c.conkey = ARRAY[
        (SELECT attnum FROM pg_attribute WHERE attrelid = 'public.invoices'::regclass AND attname = 'contract_id'),
        (SELECT attnum FROM pg_attribute WHERE attrelid = 'public.invoices'::regclass AND attname = 'period')
      ]::smallint[]
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM public.invoices
      GROUP BY contract_id, period
      HAVING count(*) > 1
    ) THEN
      RAISE EXCEPTION 'Tidak dapat menambahkan UNIQUE(contract_id, period): ditemukan invoice duplikat.';
    END IF;

    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_contract_period_unique UNIQUE (contract_id, period);
  END IF;
END $$;

-- 2. Fungsi idempotent penerbitan tagihan bulanan otomatis.
-- Parameter tanggal memudahkan demo/manual test; cron memakai tanggal WIB hari ini.
DROP FUNCTION IF EXISTS public.generate_monthly_invoices();
CREATE OR REPLACE FUNCTION public.generate_monthly_invoices(
  p_as_of date DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date)
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_period char(7) := to_char(p_as_of, 'YYYY-MM');
  v_period_start date := date_trunc('month', p_as_of)::date;
  v_period_end date := (date_trunc('month', p_as_of) + interval '1 month - 1 day')::date;
  v_billing_day int;
  v_should_issue boolean;
  v_due_date date;
  v_invoice_no text;
  v_created_count integer := 0;
  v_row_count integer := 0;
  v_items jsonb;
  v_principal numeric(12,0);
  v_rec record;
BEGIN
  IF p_as_of IS NULL THEN
    RAISE EXCEPTION 'Tanggal proses invoice tidak boleh NULL.';
  END IF;

  -- RPC hanya untuk owner. Panggilan pg_cron/SQL Editor berjalan tanpa auth.uid().
  IF auth.uid() IS NOT NULL AND NOT public.is_owner() THEN
    RAISE EXCEPTION 'Hanya pemilik kos yang dapat menjalankan penerbitan invoice.';
  END IF;

  FOR v_rec IN
    SELECT
      c.id AS contract_id,
      c.due_day,
      c.monthly_rent,
      c.start_date,
      c.end_date,
      r.code AS room_code
    FROM public.contracts c
    JOIN public.rooms r ON r.id = c.room_id
    WHERE c.active = true
      AND c.start_date <= p_as_of
      AND (c.end_date IS NULL OR p_as_of <= c.end_date)
  LOOP
    v_should_issue := false;
    v_due_date := NULL;

    -- Invoice pertama mengikuti tanggal masuk (termasuk tanggal 29-31).
    IF p_as_of = v_rec.start_date THEN
      v_should_issue := true;
      v_due_date := (v_rec.start_date + 5);
    ELSIF v_period_start > date_trunc('month', v_rec.start_date)::date THEN
      -- Kontrak masuk tanggal 29-31 memiliki due_day 28; invoice berulang
      -- pertama jatuh pada tanggal 28 bulan berikutnya.
      v_billing_day := LEAST(v_rec.due_day, 28);
      IF EXTRACT(DAY FROM p_as_of)::int = v_billing_day THEN
        v_should_issue := true;
        v_due_date := (p_as_of + 5);
      END IF;
    END IF;

    -- Tidak terbitkan invoice jika tanggal penerbitannya melewati end_date.
    IF v_rec.end_date IS NOT NULL AND p_as_of > v_rec.end_date THEN
      v_should_issue := false;
    END IF;

    IF v_should_issue THEN
      v_invoice_no := 'INV-' || to_char(p_as_of, 'YYYYMM') || '-' || v_rec.room_code;

      -- Hindari bentrok unique invoice_no jika kamar sempat berpindah penyewa di bulan yang sama
      IF EXISTS (SELECT 1 FROM public.invoices WHERE invoice_no = v_invoice_no) THEN
        v_invoice_no := v_invoice_no || '-' || upper(substr(replace(v_rec.contract_id::text, '-', ''), 1, 8));
      END IF;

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
      FROM public.contract_addons ca
      JOIN public.addon_catalog ac ON ac.id = ca.addon_id
      WHERE ca.contract_id = v_rec.contract_id
        AND ca.active_from <= v_period_end
        AND (ca.active_to IS NULL OR ca.active_to >= v_period_start);

      SELECT COALESCE(SUM((item->>'amount')::numeric), 0)
      INTO v_principal
      FROM jsonb_array_elements(v_items) AS expanded(item);

      INSERT INTO public.invoices (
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
        v_due_date,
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

REVOKE ALL ON FUNCTION public.generate_monthly_invoices(date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generate_monthly_invoices(date) FROM anon;
GRANT EXECUTE ON FUNCTION public.generate_monthly_invoices(date) TO authenticated;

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
