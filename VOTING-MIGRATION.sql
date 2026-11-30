-- EXTREME HUB community likes/dislikes
-- Run once in Supabase SQL Editor. Existing eh_bucket_likes remains untouched.

CREATE TABLE IF NOT EXISTS public.eh_bucket_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_list_id uuid NOT NULL REFERENCES public.bucket_lists(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vote smallint NOT NULL CHECK (vote IN (-1, 1)),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket_list_id, user_id)
);

-- Preserve existing bucket likes as positive votes.
INSERT INTO public.eh_bucket_votes (bucket_list_id, user_id, vote)
SELECT bucket_list_id, user_id, 1
FROM public.eh_bucket_likes
ON CONFLICT (bucket_list_id, user_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.eh_recommendation_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id uuid NOT NULL REFERENCES public.eh_public_recommendations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vote smallint NOT NULL CHECK (vote IN (-1, 1)),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (recommendation_id, user_id)
);

CREATE INDEX IF NOT EXISTS eh_bucket_votes_list_idx
  ON public.eh_bucket_votes(bucket_list_id);
CREATE INDEX IF NOT EXISTS eh_recommendation_votes_item_idx
  ON public.eh_recommendation_votes(recommendation_id);

ALTER TABLE public.eh_bucket_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eh_recommendation_votes ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.eh_bucket_votes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.eh_bucket_votes TO authenticated;
GRANT SELECT ON public.eh_recommendation_votes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.eh_recommendation_votes TO authenticated;

DROP POLICY IF EXISTS "eh bucket votes public read" ON public.eh_bucket_votes;
CREATE POLICY "eh bucket votes public read"
ON public.eh_bucket_votes FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "eh bucket votes own insert" ON public.eh_bucket_votes;
CREATE POLICY "eh bucket votes own insert"
ON public.eh_bucket_votes FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.bucket_lists b
    WHERE b.id = bucket_list_id AND b.is_public = true AND b.owner_id <> auth.uid()
  )
);

DROP POLICY IF EXISTS "eh bucket votes own update" ON public.eh_bucket_votes;
CREATE POLICY "eh bucket votes own update"
ON public.eh_bucket_votes FOR UPDATE TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.bucket_lists b
    WHERE b.id = bucket_list_id AND b.is_public = true AND b.owner_id <> auth.uid()
  )
)
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.bucket_lists b
    WHERE b.id = bucket_list_id AND b.is_public = true AND b.owner_id <> auth.uid()
  )
);

DROP POLICY IF EXISTS "eh bucket votes own delete" ON public.eh_bucket_votes;
CREATE POLICY "eh bucket votes own delete"
ON public.eh_bucket_votes FOR DELETE TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "eh recommendation votes public read" ON public.eh_recommendation_votes;
CREATE POLICY "eh recommendation votes public read"
ON public.eh_recommendation_votes FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "eh recommendation votes own insert" ON public.eh_recommendation_votes;
CREATE POLICY "eh recommendation votes own insert"
ON public.eh_recommendation_votes FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.eh_public_recommendations r
    WHERE r.id = recommendation_id AND r.user_id <> auth.uid()
  )
);

DROP POLICY IF EXISTS "eh recommendation votes own update" ON public.eh_recommendation_votes;
CREATE POLICY "eh recommendation votes own update"
ON public.eh_recommendation_votes FOR UPDATE TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.eh_public_recommendations r
    WHERE r.id = recommendation_id AND r.user_id <> auth.uid()
  )
)
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.eh_public_recommendations r
    WHERE r.id = recommendation_id AND r.user_id <> auth.uid()
  )
);

DROP POLICY IF EXISTS "eh recommendation votes own delete" ON public.eh_recommendation_votes;
CREATE POLICY "eh recommendation votes own delete"
ON public.eh_recommendation_votes FOR DELETE TO authenticated
USING (user_id = auth.uid());
