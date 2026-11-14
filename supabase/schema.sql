-- KosPay schema (PostgreSQL / Supabase). Jalankan di SQL Editor.
create type user_role as enum ('owner','tenant');
create type room_status as enum ('terisi','kosong','pemeliharaan');
create type invoice_status as enum ('belum_bayar','menunggu_verifikasi','lunas');
create type payment_status as enum ('menunggu','disetujui','ditolak');
create type ticket_status as enum ('dilaporkan','diproses','selesai');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null, role user_role not null default 'tenant',
  phone text, telegram_username text, telegram_chat_id bigint, created_at timestamptz default now());

create table rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null, wing char(1) not null check (wing in ('A','B')),
  floor int not null, price numeric(12,0) not null default 600000,
  status room_status not null default 'kosong', facilities text[] default '{}');

create table contracts (
  id uuid primary key default gen_random_uuid(),
  contract_no text unique not null,
  room_id uuid not null references rooms on delete restrict,
  tenant_id uuid not null references profiles on delete restrict,
  start_date date not null, end_date date,           -- null = open-ended
  due_day int not null check (due_day between 1 and 28), -- cap tgl 28
  monthly_rent numeric(12,0) not null, auto_renew boolean default true,
  active boolean default true, created_at timestamptz default now());
-- Overlap protection
create extension if not exists btree_gist;
alter table contracts add constraint no_overlap exclude using gist (
  room_id with =, daterange(start_date, coalesce(end_date,'infinity'), '[]') with &&) where (active);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_no text unique not null,
  contract_id uuid not null references contracts on delete cascade,
  period char(7) not null,  -- 'YYYY-MM'
  due_date date not null, rent numeric(12,0) not null,
  fine numeric(12,0) not null default 0,
  status invoice_status not null default 'belum_bayar',
  created_at timestamptz default now(), unique (contract_id, period));

create table payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices on delete cascade,
  amount numeric(12,0) not null, transfer_at timestamptz not null,
  proof_url text, status payment_status not null default 'menunggu',
  reviewed_by uuid references profiles, reviewed_at timestamptz, note text,
  created_at timestamptz default now());
-- hanya 1 pengajuan aktif per invoice
create unique index one_active_payment on payments(invoice_id) where status='menunggu';

create table notification_logs (
  id bigint generated always as identity primary key,
  tenant_id uuid references profiles, kind text not null, channel text default 'telegram',
  status text default 'terkirim', payload jsonb, sent_at timestamptz default now());

create table tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_no text unique not null, room_id uuid references rooms,
  reporter_id uuid references profiles, category text, priority text default 'sedang',
  title text not null, description text, status ticket_status default 'dilaporkan',
  technician text, scheduled_at timestamptz, cost numeric(12,0),
  created_at timestamptz default now());

-- Denda: grace 7 hari, Rp10.000/hari mulai hari ke-8, maks Rp150.000
create or replace function calc_fine(due date, paid date) returns numeric language sql immutable as $$
  select least(150000, greatest(0, (paid - due) - 7) * 10000)::numeric $$;

-- Setujui pembayaran: kunci denda sesuai tanggal transfer, tandai lunas
create or replace function approve_payment(p_id uuid) returns void language plpgsql security definer as $$
declare v_pay payments; v_inv invoices;
begin
  if not exists (select 1 from profiles where id=auth.uid() and role='owner') then raise exception 'forbidden'; end if;
  select * into v_pay from payments where id=p_id and status='menunggu' for update;
  if not found then raise exception 'pengajuan tidak ditemukan'; end if;
  select * into v_inv from invoices where id=v_pay.invoice_id;
  update invoices set fine=calc_fine(due_date, v_pay.transfer_at::date), status='lunas' where id=v_inv.id;
  update payments set status='disetujui', reviewed_by=auth.uid(), reviewed_at=now() where id=p_id;
end $$;

create or replace function reject_payment(p_id uuid, p_note text) returns void language plpgsql security definer as $$
declare v_inv uuid;
begin
  if not exists (select 1 from profiles where id=auth.uid() and role='owner') then raise exception 'forbidden'; end if;
  update payments set status='ditolak', note=p_note, reviewed_by=auth.uid(), reviewed_at=now()
    where id=p_id and status='menunggu' returning invoice_id into v_inv;
  update invoices set status='belum_bayar' where id=v_inv;
end $$;

-- Cron harian 00:01 WIB (pg_cron): perbarui denda berjalan
-- select cron.schedule('daily-fine','1 17 * * *', $$
--   update invoices set fine=calc_fine(due_date,current_date) where status='belum_bayar' $$);

-- Row Level Security
create or replace function is_owner() returns boolean language sql stable security definer as
$$ select exists(select 1 from profiles where id=auth.uid() and role='owner') $$;
alter table profiles enable row level security; alter table rooms enable row level security;
alter table contracts enable row level security; alter table invoices enable row level security;
alter table payments enable row level security; alter table notification_logs enable row level security;
alter table tickets enable row level security;
create policy p_profiles on profiles for all using (is_owner() or id=auth.uid());
create policy p_rooms on rooms for select using (auth.uid() is not null);
create policy p_rooms_w on rooms for all using (is_owner());
create policy p_contracts on contracts for all using (is_owner() or tenant_id=auth.uid());
create policy p_invoices on invoices for all using (is_owner() or exists(select 1 from contracts c where c.id=contract_id and c.tenant_id=auth.uid()));
create policy p_payments on payments for all using (is_owner() or exists(select 1 from invoices i join contracts c on c.id=i.contract_id where i.id=invoice_id and c.tenant_id=auth.uid()));
create policy p_notif on notification_logs for all using (is_owner());
create policy p_tickets on tickets for all using (is_owner() or reporter_id=auth.uid());

-- Seed 14 kamar (Lorong A lantai 1, Lorong B lantai 2)
insert into rooms(code,wing,floor) select 'A0'||g,'A',1 from generate_series(1,7) g;
insert into rooms(code,wing,floor) select 'B0'||g,'B',2 from generate_series(1,7) g;
-- Storage: buat bucket privat "receipts" untuk bukti transfer.
