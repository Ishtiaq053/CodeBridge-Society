-- Run once in the new CodeBridge Supabase project's SQL editor.
-- This schema is separate from the Smart School project in the parent workspace.
create extension if not exists pgcrypto;

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(full_name) between 2 and 120),
  email text not null check (length(email) between 3 and 254),
  class_grade text not null check (length(class_grade) between 1 and 80),
  whatsapp text not null check (length(whatsapp) between 7 and 32),
  interest text not null check (interest in ('Computer Science','Accounting','Economics','Business','Finance')),
  suitability text not null check (length(suitability) between 1 and 5000),
  leadership text not null check (length(leadership) between 1 and 5000),
  status text not null default 'new' check (status in ('new','reviewing','accepted','declined')),
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  body text not null check (length(body) between 1 and 5000),
  published_on date default current_date,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  description text not null check (length(description) between 1 and 5000),
  achieved_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  description text not null check (length(description) between 1 and 5000),
  members text not null default '' check (length(members) <= 500),
  project_url text not null default '' check (length(project_url) <= 500),
  completed_on date,
  image_path text not null default '' check (length(image_path) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(full_name) between 1 and 120),
  role text not null check (length(role) between 1 and 120),
  bio text not null default '' check (length(bio) <= 2000),
  joined_year integer check (joined_year between 2000 and 2100),
  image_path text not null default '' check (length(image_path) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.application_rate_limits (
  ip_hash text not null,
  window_start date not null default current_date,
  requests integer not null default 0 check (requests >= 0),
  primary key (ip_hash, window_start)
);

create or replace function public.consume_application_slot(p_ip_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare accepted boolean := false;
begin
  insert into public.application_rate_limits(ip_hash, window_start, requests)
  values (p_ip_hash, current_date, 1)
  on conflict (ip_hash, window_start) do update
    set requests = public.application_rate_limits.requests + 1
    where public.application_rate_limits.requests < 5
  returning true into accepted;
  delete from public.application_rate_limits where window_start < current_date - 2;
  return coalesce(accepted, false);
end;
$$;

alter table public.applications enable row level security;
alter table public.announcements enable row level security;
alter table public.events enable row level security;
alter table public.achievements enable row level security;
alter table public.projects enable row level security;
alter table public.members enable row level security;
alter table public.application_rate_limits enable row level security;

revoke all on public.applications, public.announcements, public.events, public.achievements,
  public.projects, public.members, public.application_rate_limits from anon, authenticated;
grant all on public.applications, public.announcements, public.events, public.achievements,
  public.projects, public.members, public.application_rate_limits to service_role;
revoke all on function public.consume_application_slot(text) from public, anon, authenticated;
grant execute on function public.consume_application_slot(text) to service_role;

-- Pictures are public to view. There are deliberately no storage.objects policies, so browsers
-- cannot upload, replace, list or delete files; only the server function can.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 2097152, array['image/jpeg'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- After creating the designated admin in Authentication, replace the UUID below.
-- Update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
--   || '{"role":"admin"}'::jsonb where id = '<AUTH_USER_UUID>'::uuid;
