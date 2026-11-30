-- Extreme Hub feature migration
-- Run this file in Supabase SQL Editor. It intentionally leaves the existing supabase/ folder untouched.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS description text;

-- One row per level in a user's bucket list.
CREATE TABLE IF NOT EXISTS public.eh_bucket_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_list_id uuid NOT NULL REFERENCES public.bucket_lists(id) ON DELETE CASCADE,
  level_id text NOT NULL,
  level_name text NOT NULL,
  aredl_position integer NOT NULL DEFAULT 0,
  tags text[] NOT NULL DEFAULT '{}',
  is_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket_list_id, level_id)
);

CREATE TABLE IF NOT EXISTS public.eh_bucket_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_list_id uuid NOT NULL REFERENCES public.bucket_lists(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket_list_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.eh_favorite_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  level_id text NOT NULL,
  level_name text NOT NULL,
  aredl_position integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, level_id)
);

CREATE TABLE IF NOT EXISTS public.eh_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS eh_bucket_items_list_idx ON public.eh_bucket_items(bucket_list_id);
CREATE INDEX IF NOT EXISTS eh_notifications_recipient_created_idx ON public.eh_notifications(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS eh_favorite_levels_user_idx ON public.eh_favorite_levels(user_id);

-- Enforce three lists per account even if a client bypasses the UI.
CREATE OR REPLACE FUNCTION public.eh_limit_bucket_lists()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.bucket_lists WHERE owner_id = NEW.owner_id) >= 3 THEN
    RAISE EXCEPTION '한 사람당 버킷리스트는 최대 3개까지 만들 수 있습니다.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS eh_bucket_list_limit_trigger ON public.bucket_lists;
CREATE TRIGGER eh_bucket_list_limit_trigger
BEFORE INSERT ON public.bucket_lists
FOR EACH ROW EXECUTE FUNCTION public.eh_limit_bucket_lists();

-- Enforce 30 levels per list.
CREATE OR REPLACE FUNCTION public.eh_limit_bucket_items()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE item_count integer;
BEGIN
  SELECT count(*) INTO item_count
  FROM public.eh_bucket_items
  WHERE bucket_list_id = NEW.bucket_list_id;
  IF item_count >= 30 THEN
    RAISE EXCEPTION '버킷리스트 하나에는 최대 30개 레벨만 추가할 수 있습니다.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS eh_bucket_item_limit_trigger ON public.eh_bucket_items;
CREATE TRIGGER eh_bucket_item_limit_trigger
BEFORE INSERT ON public.eh_bucket_items
FOR EACH ROW EXECUTE FUNCTION public.eh_limit_bucket_items();

ALTER TABLE public.eh_bucket_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eh_bucket_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eh_favorite_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eh_notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.eh_bucket_items TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.eh_bucket_likes TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.eh_favorite_levels TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.eh_notifications TO authenticated;

DROP POLICY IF EXISTS "eh bucket items readable" ON public.eh_bucket_items;
CREATE POLICY "eh bucket items readable" ON public.eh_bucket_items
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.bucket_lists b
          WHERE b.id = bucket_list_id AND (b.owner_id = auth.uid() OR b.is_public = true))
);
DROP POLICY IF EXISTS "eh bucket items owner insert" ON public.eh_bucket_items;
CREATE POLICY "eh bucket items owner insert" ON public.eh_bucket_items
FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.bucket_lists b WHERE b.id = bucket_list_id AND b.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "eh bucket items owner update" ON public.eh_bucket_items;
CREATE POLICY "eh bucket items owner update" ON public.eh_bucket_items
FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.bucket_lists b WHERE b.id = bucket_list_id AND b.owner_id = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.bucket_lists b WHERE b.id = bucket_list_id AND b.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "eh bucket items owner delete" ON public.eh_bucket_items;
CREATE POLICY "eh bucket items owner delete" ON public.eh_bucket_items
FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.bucket_lists b WHERE b.id = bucket_list_id AND b.owner_id = auth.uid())
);

DROP POLICY IF EXISTS "eh likes readable" ON public.eh_bucket_likes;
CREATE POLICY "eh likes readable" ON public.eh_bucket_likes
FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "eh likes own insert" ON public.eh_bucket_likes;
CREATE POLICY "eh likes own insert" ON public.eh_bucket_likes
FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "eh likes own delete" ON public.eh_bucket_likes;
CREATE POLICY "eh likes own delete" ON public.eh_bucket_likes
FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "eh favorites own all" ON public.eh_favorite_levels;
CREATE POLICY "eh favorites own all" ON public.eh_favorite_levels
FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "eh notifications recipient read" ON public.eh_notifications;
CREATE POLICY "eh notifications recipient read" ON public.eh_notifications
FOR SELECT TO authenticated USING (recipient_id = auth.uid() OR sender_id = auth.uid());
DROP POLICY IF EXISTS "eh notifications sender insert" ON public.eh_notifications;
CREATE POLICY "eh notifications sender insert" ON public.eh_notifications
FOR INSERT TO authenticated WITH CHECK (sender_id = auth.uid());
DROP POLICY IF EXISTS "eh notifications recipient update" ON public.eh_notifications;
CREATE POLICY "eh notifications recipient update" ON public.eh_notifications
FOR UPDATE TO authenticated USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());
DROP POLICY IF EXISTS "eh notifications recipient delete" ON public.eh_notifications;
CREATE POLICY "eh notifications recipient delete" ON public.eh_notifications
FOR DELETE TO authenticated USING (recipient_id = auth.uid());


-- Public profile cards are visible to authenticated users; profile writes remain owner-only.
DROP POLICY IF EXISTS "eh profiles public read" ON public.profiles;
CREATE POLICY "eh profiles public read" ON public.profiles
FOR SELECT TO authenticated USING (true);

-- Favorite level names may be displayed on public profiles, but only owners can change them.
DROP POLICY IF EXISTS "eh favorites public read" ON public.eh_favorite_levels;
CREATE POLICY "eh favorites public read" ON public.eh_favorite_levels
FOR SELECT TO authenticated USING (true);

-- Clear records: allow signed-in users to view public clear histories,
-- while restricting inserts and edits to the record owner.
ALTER TABLE public.clears ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.clears TO authenticated;

DROP POLICY IF EXISTS "eh clears authenticated read" ON public.clears;
CREATE POLICY "eh clears authenticated read" ON public.clears
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "eh clears owner insert" ON public.clears;
CREATE POLICY "eh clears owner insert" ON public.clears
FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "eh clears owner update" ON public.clears;
CREATE POLICY "eh clears owner update" ON public.clears
FOR UPDATE TO authenticated USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

