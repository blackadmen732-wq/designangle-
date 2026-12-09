-- Artist age eligibility (DRAFT: tested on a local copy, not applied; the owner applies it).
--
-- The terms already say artist accounts are for people 16 or older; until now nothing checked it.
-- An artist answers one question once: 18 or older, or 16-17. No birth date is asked or kept, and
-- the answer is never shown publicly (no public function returns it). Under 16: nothing is saved
-- and the Studio explains that artist accounts are not open to them.
--
-- Publishing music grants licences, so it needs more than listening does:
--   18+    may upload and make songs live
--   16-17  may set up a profile; uploading waits for a parent or guardian to authorise it.
--          That process needs legal review first, so guardian_authorized_at is set only by
--          SONVORA's server (no grant to artists) and nothing sets it yet.
-- Self-declared, like every other confirmation an artist makes; a lawyer should decide whether
-- that is enough in each country (see terms.html, open questions).

alter table public.profiles
  add column if not exists age_band text check (age_band in ('16-17', '18+')),
  add column if not exists age_confirmed_at timestamptz,
  add column if not exists guardian_authorized_at timestamptz;

-- the answer is given once; changing it afterwards goes through SONVORA, so it cannot be flipped to
-- get past the check and back
create or replace function public.confirm_age(p_band text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = 'insufficient_privilege'; end if;
  if p_band not in ('16-17', '18+') then raise exception 'unknown age band' using errcode = 'check_violation'; end if;
  update public.profiles set age_band = p_band, age_confirmed_at = now()
   where id = auth.uid() and age_band is null;
  if not found then raise exception 'age already confirmed' using errcode = 'check_violation'; end if;
end $$;
revoke execute on function public.confirm_age(text) from public, anon;
grant execute on function public.confirm_age(text) to authenticated;

-- may this account publish music? Used by the upload policy and by make_live.
create or replace function public.can_publish(p_owner uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_owner
                  and (p.age_band = '18+' or (p.age_band = '16-17' and p.guardian_authorized_at is not null)));
$$;
revoke execute on function public.can_publish(uuid) from public, anon;
grant execute on function public.can_publish(uuid) to authenticated;

-- uploads: in addition to the existing rules (restrictive: both must pass)
drop policy if exists "artists: eligible to publish" on public.tracks;
create policy "artists: eligible to publish" on public.tracks as restrictive for insert to authenticated
  with check (public.can_publish(auth.uid()));

-- going live: the same check, on top of the usage-rights rules (20261208140000_usage_rights.sql)
create or replace function public.make_live(p_track text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.tracks;
begin
  perform public.own_track(p_track, array['approved']);
  select * into t from public.tracks where id = p_track;
  if not public.can_publish(t.owner) then
    raise exception 'Publishing needs an artist aged 18 or over, or a guardian''s authorisation' using errcode = '42501';
  end if;
  if not (t.allow_online_video or t.allow_monetized or t.allow_commercial or t.allow_film or t.allow_games
          or t.allow_ai_assisted or t.allow_ai_visuals or t.allow_modifications) then
    raise exception 'Tick at least one use before making a song live' using errcode = '23514';
  end if;
  if t.attribution_terms is null then
    raise exception 'Accept the credit terms before making a song live' using errcode = '23514';
  end if;
  perform public.ensure_slug(t.owner);
  update public.tracks set status = 'live', publish_requested = true where id = p_track;
end $$;
