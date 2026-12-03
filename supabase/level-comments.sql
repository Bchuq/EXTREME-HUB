-- Extreme Hub: level comments and likes
CREATE TABLE IF NOT EXISTS public.level_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content varchar(1000) NOT NULL CHECK (length(btrim(content)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Allow a user to post multiple comments on the same level.
ALTER TABLE public.level_comments
  DROP CONSTRAINT IF EXISTS unique_user_level_comment;

CREATE TABLE IF NOT EXISTS public.level_comment_likes (
  comment_id uuid NOT NULL REFERENCES public.level_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (comment_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_level_comments_level_created
  ON public.level_comments (level_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_level_comment_likes_user
  ON public.level_comment_likes (user_id);

ALTER TABLE public.level_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.level_comment_likes ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.level_comments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.level_comments TO authenticated;
GRANT SELECT ON public.level_comment_likes TO anon, authenticated;
GRANT INSERT, DELETE ON public.level_comment_likes TO authenticated;

DROP POLICY IF EXISTS "Anyone can read level comments" ON public.level_comments;
CREATE POLICY "Anyone can read level comments"
  ON public.level_comments FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can create their own level comments" ON public.level_comments;
CREATE POLICY "Users can create their own level comments"
  ON public.level_comments FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own level comments" ON public.level_comments;
CREATE POLICY "Users can update their own level comments"
  ON public.level_comments FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their own level comments" ON public.level_comments;
CREATE POLICY "Users can delete their own level comments"
  ON public.level_comments FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can read comment likes" ON public.level_comment_likes;
CREATE POLICY "Anyone can read comment likes"
  ON public.level_comment_likes FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can like as themselves" ON public.level_comment_likes;
CREATE POLICY "Users can like as themselves"
  ON public.level_comment_likes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can remove their own likes" ON public.level_comment_likes;
CREATE POLICY "Users can remove their own likes"
  ON public.level_comment_likes FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
