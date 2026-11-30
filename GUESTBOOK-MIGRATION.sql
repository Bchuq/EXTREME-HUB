-- EXTREME HUB: use the existing public.profile_guestbook table.
-- This migration does not create or copy guestbook rows; existing entries stay in place.

CREATE INDEX IF NOT EXISTS profile_guestbook_profile_created_idx
  ON public.profile_guestbook (profile_id, created_at DESC);

ALTER TABLE public.profile_guestbook ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.profile_guestbook TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.profile_guestbook TO authenticated;

DROP POLICY IF EXISTS "eh profile guestbook public read" ON public.profile_guestbook;
CREATE POLICY "eh profile guestbook public read"
ON public.profile_guestbook
FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "eh profile guestbook insert own" ON public.profile_guestbook;
CREATE POLICY "eh profile guestbook insert own"
ON public.profile_guestbook
FOR INSERT TO authenticated
WITH CHECK (author_id = auth.uid() AND profile_id <> auth.uid());

DROP POLICY IF EXISTS "eh profile guestbook update own" ON public.profile_guestbook;
CREATE POLICY "eh profile guestbook update own"
ON public.profile_guestbook
FOR UPDATE TO authenticated
USING (author_id = auth.uid())
WITH CHECK (author_id = auth.uid());

DROP POLICY IF EXISTS "eh profile guestbook author or owner delete" ON public.profile_guestbook;
CREATE POLICY "eh profile guestbook author or owner delete"
ON public.profile_guestbook
FOR DELETE TO authenticated
USING (author_id = auth.uid() OR profile_id = auth.uid());
