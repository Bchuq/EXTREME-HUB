-- EXTREME HUB: persist custom order for bucket-list levels.
-- Run this once in Supabase SQL Editor.

ALTER TABLE public.eh_bucket_items
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

-- Preserve the current display order for existing rows when initializing the new column.
WITH ranked AS (
  SELECT id,
         row_number() OVER (PARTITION BY bucket_list_id ORDER BY created_at ASC, id ASC) - 1 AS new_order
  FROM public.eh_bucket_items
)
UPDATE public.eh_bucket_items AS item
SET sort_order = ranked.new_order
FROM ranked
WHERE item.id = ranked.id;

CREATE INDEX IF NOT EXISTS eh_bucket_items_order_idx
  ON public.eh_bucket_items(bucket_list_id, sort_order, created_at);

GRANT UPDATE (sort_order) ON public.eh_bucket_items TO authenticated;

-- Public bucket cards show the owner's Geometry Dash nickname.
-- Expose only the two required profile columns to logged-out visitors.
GRANT SELECT (id, gd_nickname) ON public.profiles TO anon;
DROP POLICY IF EXISTS "eh profiles anon nickname read" ON public.profiles;
CREATE POLICY "eh profiles anon nickname read"
ON public.profiles FOR SELECT TO anon USING (true);
