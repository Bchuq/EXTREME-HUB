-- EXTREME HUB: allow users to delete only their own clear records.
ALTER TABLE public.clears ENABLE ROW LEVEL SECURITY;
GRANT DELETE ON public.clears TO authenticated;

DROP POLICY IF EXISTS "eh clears owner delete" ON public.clears;
CREATE POLICY "eh clears owner delete" ON public.clears
FOR DELETE TO authenticated
USING (user_id = auth.uid());
