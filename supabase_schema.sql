-- ============================================================================
-- JST People Booking Planner — Supabase Table & Realtime Setup
-- วิธีใช้: เปิด Supabase -> SQL Editor -> New query -> วางโค้ดนี้ทั้งหมดแล้วกด Run
-- ============================================================================

create table if not exists public.booking_projects (
  id text primary key,
  title text not null,
  data jsonb not null,
  version bigint not null default 1,
  updated_by text not null default '',
  update_note text not null default '',
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);

-- Index สำหรับดึงแผนที่ยังไม่ถูกลบเรียงตามเวลาอัปเดตล่าสุด
create index if not exists idx_booking_projects_active
  on public.booking_projects (deleted, updated_at desc);

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.booking_projects to anon, authenticated;

-- เปิด Row Level Security (RLS) พร้อมนโยบายใช้งานร่วมกันภายในทีม
alter table public.booking_projects enable row level security;

drop policy if exists "Allow team read booking_projects" on public.booking_projects;
create policy "Allow team read booking_projects"
  on public.booking_projects
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow team insert booking_projects" on public.booking_projects;
create policy "Allow team insert booking_projects"
  on public.booking_projects
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow team update booking_projects" on public.booking_projects;
create policy "Allow team update booking_projects"
  on public.booking_projects
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- เปิด Realtime เพื่อให้ทุกคนที่เปิดเว็บอยู่ได้รับการแจ้งเตือนทันทีที่มีคนกดบันทึก
alter publication supabase_realtime add table public.booking_projects;
