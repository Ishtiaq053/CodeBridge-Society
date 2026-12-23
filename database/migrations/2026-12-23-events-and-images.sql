-- Upgrades an existing CodeBridge database: events, pictures and the image bucket.
-- Run once in the Supabase SQL editor BEFORE deploying the matching site version.
-- Safe to run again. New projects get all of this from database/schema.sql.
begin;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  description text not null check (length(description) between 1 and 5000),
  event_date date not null,
  location text not null default '' check (length(location) <= 160),
  image_path text not null default '' check (length(image_path) <= 100),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects add column if not exists image_path text not null default '' check (length(image_path) <= 100);
alter table public.members add column if not exists image_path text not null default '' check (length(image_path) <= 100);

-- Only the server function (service_role) may touch the table.
alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant all on public.events to service_role;

-- Public to view. There are deliberately no storage.objects policies, so browsers cannot
-- upload, replace, list or delete files; only the server function can.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 2097152, array['image/jpeg'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

commit;
