-- The artist deletes a song from the studio: the browser removes the file first (owner-only
-- storage policy), then the row; its screening job and appeals go with it.
grant delete on public.tracks to authenticated;
create policy "own tracks: delete" on public.tracks for delete to authenticated using (owner = (select auth.uid()));
