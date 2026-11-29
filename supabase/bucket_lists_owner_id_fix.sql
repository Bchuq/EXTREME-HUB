-- Extreme Hub: align bucket_lists ownership with the existing owner_id column.
-- Run this in Supabase SQL Editor. This does not rename or delete existing columns.

alter table public.bucket_lists enable row level security;

drop policy if exists "Users read own buckets" on public.bucket_lists;
create policy "Users read own buckets"
on public.bucket_lists for select
using (auth.uid() = owner_id);

drop policy if exists "Users create own buckets" on public.bucket_lists;
create policy "Users create own buckets"
on public.bucket_lists for insert
with check (auth.uid() = owner_id);

drop policy if exists "Users update own buckets" on public.bucket_lists;
create policy "Users update own buckets"
on public.bucket_lists for update
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

drop policy if exists "Users delete own buckets" on public.bucket_lists;
create policy "Users delete own buckets"
on public.bucket_lists for delete
using (auth.uid() = owner_id);
