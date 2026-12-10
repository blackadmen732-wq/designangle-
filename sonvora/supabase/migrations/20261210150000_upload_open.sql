-- Uploading opens straight onto the upload, with nothing to answer first (owner's decision, 10 Dec 2026).
-- The age question and the guardian step no longer gate uploads or going live: an artist declares that
-- they are 16 or older (under 18 with a parent or guardian's OK) in the small print they accept by
-- submitting a song, recorded through accept_terms with the version shown (20261210120000_accept_terms.sql)
-- and with the song itself in TRACE. age_band, age_confirmed_at and guardian_authorized_at stay, unused,
-- so answers already given are kept. A lawyer should decide whether this is enough (terms.html, open questions).

create or replace function public.can_publish(p_owner uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_owner);
$$;
revoke execute on function public.can_publish(uuid) from public, anon;
grant execute on function public.can_publish(uuid) to authenticated;
