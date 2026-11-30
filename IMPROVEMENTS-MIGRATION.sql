-- EXTREME HUB: bucket thumbnails, public bucket visibility, and community level recommendations.
-- Run this in Supabase SQL Editor. The existing supabase/ folder does not need changes.

-- Bucket-list thumbnail URLs.
ALTER TABLE public.bucket_lists
  ADD COLUMN IF NOT EXISTS thumbnail_url text;

-- Allow everyone (including logged-out visitors) to view public bucket lists.
GRANT SELECT ON public.bucket_lists TO anon, authenticated;
DROP POLICY IF EXISTS "eh bucket lists public read" ON public.bucket_lists;
CREATE POLICY "eh bucket lists public read"
ON public.bucket_lists
FOR SELECT TO anon, authenticated
USING (is_public = true OR owner_id = auth.uid());

-- Public bucket contents can be viewed without logging in; changes remain owner-only.
GRANT SELECT ON public.eh_bucket_items TO anon, authenticated;
DROP POLICY IF EXISTS "eh bucket items public read" ON public.eh_bucket_items;
CREATE POLICY "eh bucket items public read"
ON public.eh_bucket_items
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.bucket_lists b
    WHERE b.id = bucket_list_id AND b.is_public = true
  )
  OR EXISTS (
    SELECT 1 FROM public.bucket_lists b
    WHERE b.id = bucket_list_id AND b.owner_id = auth.uid()
  )
);

-- Shared recommendations are separate from private, user-targeted notifications.
CREATE TABLE IF NOT EXISTS public.eh_public_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  level_id text NOT NULL,
  level_name text NOT NULL,
  aredl_position integer,
  tags text[] NOT NULL DEFAULT '{}',
  recommender_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS eh_public_recommendations_created_idx
  ON public.eh_public_recommendations(created_at DESC);

ALTER TABLE public.eh_public_recommendations ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.eh_public_recommendations TO anon, authenticated;
GRANT INSERT, DELETE ON public.eh_public_recommendations TO authenticated;

DROP POLICY IF EXISTS "eh public recommendations readable" ON public.eh_public_recommendations;
CREATE POLICY "eh public recommendations readable"
ON public.eh_public_recommendations
FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "eh public recommendations owner insert" ON public.eh_public_recommendations;
CREATE POLICY "eh public recommendations owner insert"
ON public.eh_public_recommendations
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "eh public recommendations owner delete" ON public.eh_public_recommendations;
CREATE POLICY "eh public recommendations owner delete"
ON public.eh_public_recommendations
FOR DELETE TO authenticated
USING (user_id = auth.uid());
