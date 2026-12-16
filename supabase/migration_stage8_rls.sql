-- Migrasi RLS owner/penghuni setelah skema utama dan migrasi fitur.

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'tenant'
  );
$$;

REVOKE ALL ON FUNCTION public.is_owner() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_tenant() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_tenant() TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_profiles ON public.profiles;
DROP POLICY IF EXISTS p_profiles_owner_all ON public.profiles;
DROP POLICY IF EXISTS p_profiles_tenant_select ON public.profiles;
DROP POLICY IF EXISTS p_profiles_tenant_update ON public.profiles;
CREATE POLICY p_profiles_owner_all ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY p_profiles_tenant_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) AND role = 'tenant' AND public.is_tenant());
CREATE POLICY p_profiles_tenant_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()) AND role = 'tenant' AND public.is_tenant())
  WITH CHECK (id = (SELECT auth.uid()) AND role = 'tenant' AND public.is_tenant());

DROP POLICY IF EXISTS p_rooms ON public.rooms;
DROP POLICY IF EXISTS p_rooms_w ON public.rooms;
DROP POLICY IF EXISTS p_rooms_owner_all ON public.rooms;
DROP POLICY IF EXISTS p_rooms_tenant_select ON public.rooms;
CREATE POLICY p_rooms_owner_all ON public.rooms
  FOR ALL TO authenticated
  USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY p_rooms_tenant_select ON public.rooms
  FOR SELECT TO authenticated
  USING (
    public.is_tenant()
    AND EXISTS (
      SELECT 1 FROM public.contracts c
      WHERE c.room_id = rooms.id AND c.tenant_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS p_contracts ON public.contracts;
DROP POLICY IF EXISTS p_contracts_owner_all ON public.contracts;
DROP POLICY IF EXISTS p_contracts_tenant_select ON public.contracts;
CREATE POLICY p_contracts_owner_all ON public.contracts
  FOR ALL TO authenticated
  USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY p_contracts_tenant_select ON public.contracts
  FOR SELECT TO authenticated
  USING (tenant_id = (SELECT auth.uid()) AND public.is_tenant());

DROP POLICY IF EXISTS p_invoices ON public.invoices;
DROP POLICY IF EXISTS p_invoices_owner_all ON public.invoices;
DROP POLICY IF EXISTS p_invoices_tenant_select ON public.invoices;
CREATE POLICY p_invoices_owner_all ON public.invoices
  FOR ALL TO authenticated
  USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY p_invoices_tenant_select ON public.invoices
  FOR SELECT TO authenticated
  USING (
    public.is_tenant()
    AND EXISTS (
      SELECT 1 FROM public.contracts c
      WHERE c.id = invoices.contract_id AND c.tenant_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS p_payments ON public.payments;
DROP POLICY IF EXISTS p_payments_owner_all ON public.payments;
DROP POLICY IF EXISTS p_payments_tenant_select ON public.payments;
CREATE POLICY p_payments_owner_all ON public.payments
  FOR ALL TO authenticated
  USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY p_payments_tenant_select ON public.payments
  FOR SELECT TO authenticated
  USING (
    public.is_tenant()
    AND EXISTS (
      SELECT 1
      FROM public.invoices i
      JOIN public.contracts c ON c.id = i.contract_id
      WHERE i.id = payments.invoice_id AND c.tenant_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS p_notif ON public.notification_logs;
DROP POLICY IF EXISTS p_notif_owner_all ON public.notification_logs;
DROP POLICY IF EXISTS p_notif_tenant_select ON public.notification_logs;
CREATE POLICY p_notif_owner_all ON public.notification_logs
  FOR ALL TO authenticated
  USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY p_notif_tenant_select ON public.notification_logs
  FOR SELECT TO authenticated
  USING (tenant_id = (SELECT auth.uid()) AND public.is_tenant());

DROP POLICY IF EXISTS p_tickets ON public.tickets;
DROP POLICY IF EXISTS p_tickets_owner_all ON public.tickets;
DROP POLICY IF EXISTS p_tickets_tenant_select ON public.tickets;
CREATE POLICY p_tickets_owner_all ON public.tickets
  FOR ALL TO authenticated
  USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY p_tickets_tenant_select ON public.tickets
  FOR SELECT TO authenticated
  USING (reporter_id = (SELECT auth.uid()) AND public.is_tenant());

REVOKE ALL ON public.profiles, public.rooms, public.contracts, public.invoices,
  public.payments, public.notification_logs, public.tickets FROM anon;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms, public.contracts,
  public.invoices, public.payments, public.notification_logs, public.tickets
  TO authenticated;

-- SECURITY DEFINER RPCs must enforce owner access themselves; server-action checks
-- alone do not protect direct RPC calls through the Data API.
CREATE OR REPLACE FUNCTION public.approve_payment(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pay public.payments%ROWTYPE;
  v_inv public.invoices%ROWTYPE;
  v_expected numeric(12,0);
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT * INTO v_pay
  FROM public.payments
  WHERE id = p_id AND status = 'menunggu'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengajuan pembayaran tidak ditemukan atau sudah ditinjau';
  END IF;

  SELECT * INTO v_inv FROM public.invoices WHERE id = v_pay.invoice_id FOR UPDATE;
  v_expected := v_inv.rent + public.calc_fine(v_inv.due_date, v_pay.transfer_at::date);
  IF v_pay.amount <> v_expected THEN
    RAISE EXCEPTION 'Nominal pembayaran tidak sesuai. Seharusnya %.', v_expected;
  END IF;

  UPDATE public.invoices
  SET fine = public.calc_fine(due_date, v_pay.transfer_at::date), status = 'lunas'
  WHERE id = v_inv.id;

  UPDATE public.payments
  SET status = 'disetujui', reviewed_by = auth.uid(), reviewed_at = now()
  WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_payment(p_id uuid, p_note text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invoice_id uuid;
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF length(trim(coalesce(p_note, ''))) < 3 THEN
    RAISE EXCEPTION 'Alasan penolakan minimal 3 karakter';
  END IF;

  UPDATE public.payments
  SET status = 'ditolak', note = trim(p_note), reviewed_by = auth.uid(), reviewed_at = now()
  WHERE id = p_id AND status = 'menunggu'
  RETURNING invoice_id INTO v_invoice_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengajuan pembayaran tidak ditemukan atau sudah ditinjau';
  END IF;

  UPDATE public.invoices SET status = 'belum_bayar' WHERE id = v_invoice_id;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_payment(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_payment(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_payment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_payment(uuid, text) TO authenticated;

COMMENT ON FUNCTION public.approve_payment(uuid) IS
  'Owner-only approval. Locks payment/invoice and verifies the amount against invoice rent plus fine at transfer date.';
COMMENT ON FUNCTION public.reject_payment(uuid, text) IS
  'Owner-only rejection with required reason; updates payment and invoice atomically.';

CREATE OR REPLACE FUNCTION public.mark_invoice_paid_cash(p_invoice_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.invoices%ROWTYPE;
  v_reviewed_at timestamptz := now();
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT * INTO v_inv
  FROM public.invoices
  WHERE id = p_invoice_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice tidak ditemukan.';
  END IF;
  IF v_inv.status <> 'belum_bayar' THEN
    RAISE EXCEPTION 'Invoice tidak dalam status belum bayar.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.payments
    WHERE invoice_id = p_invoice_id AND status = 'menunggu'
  ) THEN
    RAISE EXCEPTION 'Invoice memiliki pengajuan pembayaran yang masih menunggu verifikasi.';
  END IF;

  UPDATE public.invoices SET status = 'lunas' WHERE id = p_invoice_id;

  INSERT INTO public.payments (
    invoice_id,
    amount,
    transfer_at,
    status,
    reviewed_by,
    reviewed_at,
    note
  )
  VALUES (
    p_invoice_id,
    v_inv.rent + v_inv.fine,
    v_reviewed_at,
    'disetujui',
    auth.uid(),
    v_reviewed_at,
    'Pembayaran langsung / tunai (Diverifikasi oleh Pemilik)'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_invoice_paid_cash(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_invoice_paid_cash(uuid) TO authenticated;

COMMENT ON FUNCTION public.mark_invoice_paid_cash(uuid) IS
  'Owner-only cash payment. Locks the invoice and atomically records the payment and marks the invoice paid.';