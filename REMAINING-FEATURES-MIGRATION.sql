-- EXTREME HUB: remaining feature database migration.
-- Run in Supabase SQL Editor AFTER the existing FEATURES-MIGRATION.sql.

-- Profile theme color.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS profile_color text NOT NULL DEFAULT '#8b7cff';
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_profile_color_format;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_profile_color_format
  CHECK (profile_color ~ '^#[0-9A-Fa-f]{6}$');

-- Mobile-only leaderboard: only Mobile clears count, with each user's best score
-- per level counted once (same deduplication rule as the main leaderboard).
CREATE OR REPLACE VIEW public.leaderboard_mobile_view AS
WITH best_mobile AS (
  SELECT user_id, level_id, MAX(points)::numeric AS points
  FROM public.clears
  WHERE device = 'Mobile'
  GROUP BY user_id, level_id
)
SELECT p.id AS user_id,
       p.gd_nickname,
       p.avatar_url,
       COALESCE(SUM(b.points), 0)::numeric AS points,
       COUNT(b.level_id)::integer AS clear_count
FROM best_mobile b
JOIN public.profiles p ON p.id = b.user_id
GROUP BY p.id, p.gd_nickname, p.avatar_url;
GRANT SELECT ON public.leaderboard_mobile_view TO anon, authenticated;

-- Ensure signed-in users can read all public clear rows for recent-clear strip
-- and leaderboard aggregation. Writes remain owner-only outside admin API.
ALTER TABLE public.clears ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.clears TO authenticated;
DROP POLICY IF EXISTS "eh clears authenticated read" ON public.clears;
CREATE POLICY "eh clears authenticated read" ON public.clears
FOR SELECT TO authenticated USING (true);

-- The admin API is protected by ADMIN_USER_IDS + SUPABASE_SERVICE_ROLE_KEY on server.
-- Set these server-only environment variables (never NEXT_PUBLIC):
-- ADMIN_USER_IDS=<trusted Supabase auth user UUIDs, comma-separated>
-- SUPABASE_SERVICE_ROLE_KEY=<Supabase service_role key>


-- Public recent-clear ticker: expose only the fields displayed in the strip.
GRANT SELECT (id, level_name, user_id, cleared_at) ON public.clears TO anon;
DROP POLICY IF EXISTS "eh clears anon recent read" ON public.clears;
CREATE POLICY "eh clears anon recent read" ON public.clears
FOR SELECT TO anon USING (true);
GRANT SELECT (id, gd_nickname) ON public.profiles TO anon;

DROP POLICY IF EXISTS "eh profiles anon nickname read" ON public.profiles;
CREATE POLICY "eh profiles anon nickname read"
ON public.profiles FOR SELECT TO anon USING (true);
