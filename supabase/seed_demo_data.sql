-- ============================================================
-- LANGKAH 2: SEED DATA DEMO / SIMULASI UNTUK KOSPAY
-- Pastikan LANGKAH 1 (update_schema.sql) sudah dijalankan
-- ============================================================

-- Pastikan 14 Kamar tersedia
INSERT INTO rooms (code, wing, floor, price, status, facilities)
VALUES
  ('A01', 'A', 1, 650000, 'kosong', ARRAY['AC', 'Kasur Springbed', 'Lemari', 'WiFi', 'KM Dalam']),
  ('A02', 'A', 1, 650000, 'kosong', ARRAY['AC', 'Kasur Springbed', 'Lemari', 'WiFi', 'KM Dalam']),
  ('A03', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('A04', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('A05', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('A06', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('A07', 'A', 1, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('B01', 'B', 2, 700000, 'kosong', ARRAY['AC', 'Kasur Springbed', 'Lemari', 'Balkon', 'WiFi', 'KM Dalam']),
  ('B02', 'B', 2, 700000, 'kosong', ARRAY['AC', 'Kasur Springbed', 'Lemari', 'Balkon', 'WiFi', 'KM Dalam']),
  ('B03', 'B', 2, 650000, 'kosong', ARRAY['AC', 'Kasur', 'Lemari', 'WiFi']),
  ('B04', 'B', 2, 650000, 'kosong', ARRAY['AC', 'Kasur', 'Lemari', 'WiFi']),
  ('B05', 'B', 2, 650000, 'kosong', ARRAY['AC', 'Kasur', 'Lemari', 'WiFi']),
  ('B06', 'B', 2, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi']),
  ('B07', 'B', 2, 600000, 'kosong', ARRAY['Kipas Angin', 'Kasur', 'Lemari', 'WiFi'])
ON CONFLICT (code) DO NOTHING;

-- Masukkan 4 Penghuni Contoh & Kontrak Aktif
DO $$
DECLARE
  v_tenant_1 uuid := '11111111-1111-1111-1111-111111111111';
  v_tenant_2 uuid := '22222222-2222-2222-2222-222222222222';
  v_tenant_3 uuid := '33333333-3333-3333-3333-333333333333';
  v_tenant_4 uuid := '44444444-4444-4444-4444-444444444444';

  v_room_a01 uuid;
  v_room_a02 uuid;
  v_room_b01 uuid;
  v_room_b02 uuid;

  v_contract_1 uuid := 'aaaaaaaa-1111-1111-1111-aaaaaaaaaaaa';
  v_contract_2 uuid := 'bbbbbbbb-2222-2222-2222-bbbbbbbbbbbb';
  v_contract_3 uuid := 'cccccccc-3333-3333-3333-cccccccccccc';
  v_contract_4 uuid := 'dddddddd-4444-4444-4444-dddddddddddd';

  v_period text := to_char(CURRENT_DATE, 'YYYY-MM');
  v_inv_1 uuid;
  v_inv_2 uuid;
  v_inv_3 uuid;
  v_inv_4 uuid;
BEGIN
  -- 1. Profiles penghuni
  INSERT INTO profiles (id, full_name, role, phone, telegram_username)
  VALUES
    (v_tenant_1, 'Budi Santoso', 'tenant', '081234567890', 'budisantoso'),
    (v_tenant_2, 'Siti Rahma', 'tenant', '081987654321', 'sitirahma'),
    (v_tenant_3, 'Andi Pratama', 'tenant', '085612345678', 'andipratama'),
    (v_tenant_4, 'Dewi Lestari', 'tenant', '082198765432', 'dewilestari')
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    phone = EXCLUDED.phone,
    telegram_username = EXCLUDED.telegram_username;

  -- 2. Ambil ID kamar
  SELECT id INTO v_room_a01 FROM rooms WHERE code = 'A01';
  SELECT id INTO v_room_a02 FROM rooms WHERE code = 'A02';
  SELECT id INTO v_room_b01 FROM rooms WHERE code = 'B01';
  SELECT id INTO v_room_b02 FROM rooms WHERE code = 'B02';

  -- 3. Kontrak Sewa Aktif
  INSERT INTO contracts (id, contract_no, room_id, tenant_id, start_date, due_day, monthly_rent, active)
  VALUES
    (v_contract_1, 'KOS-2026-A01', v_room_a01, v_tenant_1, CURRENT_DATE - 60, 5, 650000, true),
    (v_contract_2, 'KOS-2026-A02', v_room_a02, v_tenant_2, CURRENT_DATE - 30, 5, 650000, true),
    (v_contract_3, 'KOS-2026-B01', v_room_b01, v_tenant_3, CURRENT_DATE - 15, 10, 700000, true),
    (v_contract_4, 'KOS-2026-B02', v_room_b02, v_tenant_4, CURRENT_DATE - 5, 15, 700000, true)
  ON CONFLICT (id) DO NOTHING;

  -- Update status kamar menjadi 'terisi'
  UPDATE rooms SET status = 'terisi' WHERE id IN (v_room_a01, v_room_a02, v_room_b01, v_room_b02);

  -- 4. Tagihan Periode Berjalan
  -- A01: Sudah LUNAS
  INSERT INTO invoices (contract_id, invoice_no, period, due_date, rent, fine, status)
  VALUES (v_contract_1, 'INV-' || to_char(CURRENT_DATE, 'YYYYMM') || '-A01', v_period, CURRENT_DATE + 1, 650000, 0, 'lunas')
  ON CONFLICT (contract_id, period) DO UPDATE SET status = 'lunas'
  RETURNING id INTO v_inv_1;

  -- A02: MENUNGGU VERIFIKASI (Sudah transfer & upload bukti)
  INSERT INTO invoices (contract_id, invoice_no, period, due_date, rent, fine, status)
  VALUES (v_contract_2, 'INV-' || to_char(CURRENT_DATE, 'YYYYMM') || '-A02', v_period, CURRENT_DATE + 2, 650000, 0, 'menunggu_verifikasi')
  ON CONFLICT (contract_id, period) DO UPDATE SET status = 'menunggu_verifikasi'
  RETURNING id INTO v_inv_2;

  -- Pengajuan pembayaran A02 (antrean verifikasi)
  IF v_inv_2 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM payments WHERE invoice_id = v_inv_2 AND status = 'menunggu') THEN
    INSERT INTO payments (invoice_id, amount, transfer_at, status)
    VALUES (v_inv_2, 650000, NOW() - interval '2 hours', 'menunggu');
  END IF;

  -- B01: BELUM BAYAR
  INSERT INTO invoices (contract_id, invoice_no, period, due_date, rent, fine, status)
  VALUES (v_contract_3, 'INV-' || to_char(CURRENT_DATE, 'YYYYMM') || '-B01', v_period, CURRENT_DATE + 5, 700000, 0, 'belum_bayar')
  ON CONFLICT (contract_id, period) DO NOTHING;

  -- B02: BELUM BAYAR
  INSERT INTO invoices (contract_id, invoice_no, period, due_date, rent, fine, status)
  VALUES (v_contract_4, 'INV-' || to_char(CURRENT_DATE, 'YYYYMM') || '-B02', v_period, CURRENT_DATE + 10, 700000, 0, 'belum_bayar')
  ON CONFLICT (contract_id, period) DO NOTHING;

  -- 5. Masukkan Tiket Keluhan contoh
  EXECUTE 'INSERT INTO tickets (ticket_no, room_id, category, priority, title, description, status, technician, cost)
    VALUES
      (''TCK-'' || to_char(CURRENT_DATE, ''YYYYMMDD'') || ''-1001'', $1, ''AC & Pendingin'', ''sedang'', ''AC Kamar Kurang Dingin'', ''Suhu AC disetel 18 tetap terasa panas.'', ''diproses'', ''Pak Joko (Teknisi AC)'', 150000),
      (''TCK-'' || to_char(CURRENT_DATE, ''YYYYMMDD'') || ''-1002'', $2, ''Saluran Air & Kran'', ''rendah'', ''Kran Air Kamar Mandi Menetes'', ''Kran wastafel sedikit bocor jika ditutup rapat.'', ''dilaporkan'', NULL, 0)
    ON CONFLICT (ticket_no) DO NOTHING'
  USING v_room_a02, v_room_b01;

  -- 6. Log Notifikasi contoh
  INSERT INTO notification_logs (tenant_id, kind, channel, status, payload)
  VALUES
    (v_tenant_1, 'Pengingat Tagihan', 'telegram', 'terkirim', jsonb_build_object('message', 'Tagihan sewa Kamar A01 telah lunas diverifikasi.')),
    (v_tenant_2, 'Pengingat Tagihan', 'telegram', 'terkirim', jsonb_build_object('message', 'Bukti pembayaran sewa Kamar A02 sedang diverifikasi oleh pemilik kos.'))
  ON CONFLICT DO NOTHING;

END $$;
