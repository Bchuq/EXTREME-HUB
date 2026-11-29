-- Run this in Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  gd_nickname text,
  discord_username text,
  updated_at timestamptz not null default now()
);

create table if not exists public.bucket_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.clears (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  level_id text not null,
  points numeric not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.bucket_lists enable row level security;
alter table public.clears enable row level security;

drop policy if exists "Profiles are readable" on public.profiles;
create policy "Profiles are readable" on public.profiles for select using (true);
drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users read own buckets" on public.bucket_lists;
create policy "Users read own buckets" on public.bucket_lists for select using (auth.uid() = user_id);
drop policy if exists "Users create own buckets" on public.bucket_lists;
create policy "Users create own buckets" on public.bucket_lists for insert with check (auth.uid() = user_id);
drop policy if exists "Users update own buckets" on public.bucket_lists;
create policy "Users update own buckets" on public.bucket_lists for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users delete own buckets" on public.bucket_lists;
create policy "Users delete own buckets" on public.bucket_lists for delete using (auth.uid() = user_id);

drop policy if exists "Users read own clears" on public.clears;
create policy "Users read own clears" on public.clears for select using (auth.uid() = user_id);
drop policy if exists "Users insert own clears" on public.clears;
create policy "Users insert own clears" on public.clears for insert with check (auth.uid() = user_id);

create or replace view public.leaderboard as
select p.id, p.gd_nickname, p.discord_username,
       coalesce(sum(c.points), 0)::numeric as total_points,
       count(c.id)::integer as clear_count
from public.profiles p
left join public.clears c on c.user_id = p.id
group by p.id, p.gd_nickname, p.discord_username;

grant select on public.leaderboard to anon, authenticated;
