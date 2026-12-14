-- DeskPulse Production Schema (includes Free (WFH), Employee Photos, and Activity Logs)
-- Run this in your Supabase SQL Editor. Safe to re-run (idempotent).

create extension if not exists pgcrypto;

-- 1. Employees table (with photo_url)
create table if not exists public.employees (
  emp_id text primary key,
  name text not null,
  current_shift text not null check (current_shift in ('Morning', 'General', 'Afternoon', 'Night_WFH')),
  photo_url text null,
  created_at timestamptz not null default now()
);

alter table public.employees add column if not exists photo_url text null;

-- 2. Desks table (Desk-1 through Desk-5)
create table if not exists public.desks (
  desk_id text primary key,
  qr_url text not null
);

-- 3. Daily Assignments table (supports Occupied, Free (Leave), and Free (WFH))
create table if not exists public.daily_assignments (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  desk_id text not null references public.desks(desk_id) on delete cascade,
  assigned_to text null,
  assigned_emp_id text null references public.employees(emp_id) on delete set null,
  assigned_shift text null check (assigned_shift in ('Morning', 'General', 'Afternoon', 'Night_WFH')),
  assigned_photo_url text null,
  leave_note text null,
  status text not null check (status in ('Occupied', 'Free (Leave)', 'Free (WFH)')),
  updated_at timestamptz not null default now(),
  unique (date, desk_id)
);

alter table public.daily_assignments add column if not exists assigned_photo_url text null;

-- Ensure existing databases allow 'Free (WFH)'
alter table public.daily_assignments drop constraint if exists daily_assignments_status_check;
alter table public.daily_assignments add constraint daily_assignments_status_check
  check (status in ('Occupied', 'Free (Leave)', 'Free (WFH)'));

create index if not exists idx_daily_assignments_date on public.daily_assignments(date);

-- 4. Daily Activity Logs (audit trail for shuffle, leave, WFH, and claims)
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  action text not null check (action in ('SHUFFLE', 'MARK_LEAVE', 'MARK_WFH', 'CLAIM_DESK', 'ROSTER_UPDATE')),
  desk_id text null,
  actor text not null,
  details text not null,
  created_at timestamptz not null default now()
);

alter table public.activity_logs drop constraint if exists activity_logs_action_check;
alter table public.activity_logs add constraint activity_logs_action_check
  check (action in ('SHUFFLE', 'MARK_LEAVE', 'MARK_WFH', 'CLAIM_DESK', 'ROSTER_UPDATE'));

create index if not exists idx_activity_logs_date on public.activity_logs(date, created_at desc);

-- Enable Row Level Security
alter table public.employees enable row level security;
alter table public.desks enable row level security;
alter table public.daily_assignments enable row level security;
alter table public.activity_logs enable row level security;

drop policy if exists "Allow public read/write on employees" on public.employees;
create policy "Allow public read/write on employees"
  on public.employees for all using (true) with check (true);

drop policy if exists "Allow public read/write on desks" on public.desks;
create policy "Allow public read/write on desks"
  on public.desks for all using (true) with check (true);

drop policy if exists "Allow public read/write on daily_assignments" on public.daily_assignments;
create policy "Allow public read/write on daily_assignments"
  on public.daily_assignments for all using (true) with check (true);

drop policy if exists "Allow public read/write on activity_logs" on public.activity_logs;
create policy "Allow public read/write on activity_logs"
  on public.activity_logs for all using (true) with check (true);

-- Enable Supabase Realtime
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'daily_assignments'
  ) then
    alter publication supabase_realtime add table public.daily_assignments;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'employees'
  ) then
    alter publication supabase_realtime add table public.employees;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'activity_logs'
  ) then
    alter publication supabase_realtime add table public.activity_logs;
  end if;
end $$;

-- Storage bucket for employee photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'employee-photos',
  'employee-photos',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public read employee-photos" on storage.objects;
create policy "Public read employee-photos"
  on storage.objects for select
  using (bucket_id = 'employee-photos');

drop policy if exists "Allow upload employee-photos" on storage.objects;
create policy "Allow upload employee-photos"
  on storage.objects for insert
  with check (bucket_id = 'employee-photos');

drop policy if exists "Allow update employee-photos" on storage.objects;
create policy "Allow update employee-photos"
  on storage.objects for update
  using (bucket_id = 'employee-photos');

-- Seed 5 Desks
insert into public.desks (desk_id, qr_url) values
  ('Desk-1', 'https://yourapp.com/desk/1'),
  ('Desk-2', 'https://yourapp.com/desk/2'),
  ('Desk-3', 'https://yourapp.com/desk/3'),
  ('Desk-4', 'https://yourapp.com/desk/4'),
  ('Desk-5', 'https://yourapp.com/desk/5')
on conflict (desk_id) do nothing;

-- Seed Sample Employees (2 Morning, 1 General, 2 Afternoon, 2 Night_WFH excluded)
insert into public.employees (emp_id, name, current_shift, photo_url) values
  ('EMP01', 'Rahul', 'Morning', null),
  ('EMP02', 'Priya', 'Morning', null),
  ('EMP03', 'Arjun', 'General', null),
  ('EMP04', 'Sneha', 'Afternoon', null),
  ('EMP05', 'Vikram', 'Afternoon', null),
  ('EMP06', 'Ananya', 'Night_WFH', null),
  ('EMP07', 'Karthik', 'Night_WFH', null)
on conflict (emp_id) do nothing;
