-- Review outcomes, the artist's own stage actions, appeals, and leaving SONVORA.
-- specs/001-sonvora-launch/data-model.md and contracts/database.md.
-- People decide: only a reviewer (console / service role) sets approved, changes_requested or
-- declined. The artist moves a song only through the functions below, each checking owner and stage.

-- ============ stages
alter table public.tracks drop constraint tracks_status_check;
alter table public.tracks add constraint tracks_status_check
  check (status in ('submitted','screening','in_review','changes_requested','approved','live','declined','withdrawn'));
alter table public.tracks
  add column reviewer_note text check (length(reviewer_note) <= 2000),
  add column reviewed_at timestamptz,
  add column live_at timestamptz;

create or replace function public.stamp_stage() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    if new.status in ('approved','changes_requested','declined') then new.reviewed_at = now(); end if;
    if new.status = 'live' then new.live_at = now(); end if;
    if new.status = 'approved' and old.status = 'live' then new.live_at = null; end if;
  end if;
  return new;
end $$;
create trigger stamp_track_stage before update on public.tracks for each row execute function public.stamp_stage();

-- the artist edits details and permissions only while the song is theirs to change
drop policy "own tracks: edit" on public.tracks;
create policy "own tracks: edit" on public.tracks for update to authenticated
  using (owner = (select auth.uid()) and status not in ('declined','withdrawn'))
  with check (owner = (select auth.uid()));

-- ============ the artist's actions
create or replace function public.own_track(p_track text, p_from text[]) returns public.tracks
language plpgsql security definer set search_path = '' as $$
declare t public.tracks;
begin
  select * into t from public.tracks where id = p_track for update;
  if t.id is null or t.owner is distinct from auth.uid() then
    raise exception 'not your song' using errcode = 'insufficient_privilege';
  end if;
  if not (t.status = any (p_from)) then
    raise exception 'not allowed while the song is %', t.status using errcode = 'check_violation';
  end if;
  return t;
end $$;
revoke execute on function public.own_track(text, text[]) from public, anon, authenticated;

create or replace function public.make_live(p_track text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.own_track(p_track, array['approved']);
  update public.tracks set status = 'live', publish_requested = true where id = p_track;
end $$;

create or replace function public.unpublish(p_track text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.own_track(p_track, array['live']);
  update public.tracks set status = 'approved', publish_requested = false where id = p_track;
end $$;

create or replace function public.withdraw_track(p_track text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.own_track(p_track, array['submitted','screening','in_review','changes_requested','approved']);
  update public.tracks set status = 'withdrawn', publish_requested = false where id = p_track;
  delete from public.screening_jobs where track_id = p_track and status in ('queued','failed');
end $$;

create or replace function public.resubmit_track(p_track text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.own_track(p_track, array['changes_requested']);
  update public.tracks set status = 'in_review' where id = p_track;
end $$;

-- ============ appeals
create table public.appeals (
  id bigint generated always as identity primary key,
  track_id text not null references public.tracks(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade,
  message text not null check (length(btrim(message)) between 10 and 2000),
  status text not null default 'open' check (status in ('open','upheld','overturned')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index appeals_one_open on public.appeals (track_id) where status = 'open';
alter table public.appeals enable row level security;
create policy "own appeals: read" on public.appeals for select to authenticated using (owner = (select auth.uid()));
revoke insert, update, delete on public.appeals from anon, authenticated;

create or replace function public.appeal_track(p_track text, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.own_track(p_track, array['declined']);
  insert into public.appeals (track_id, owner, message) values (p_track, auth.uid(), btrim(p_message));
end $$;

-- ============ what the artist may know about screening: a state, never the evidence or the error text
-- a function, not a view: owner-filtered like the actions, and no definer-rights view in the API
create or replace function public.my_screening_state()
returns table (track_id text, status text, created_at timestamptz, started_at timestamptz, finished_at timestamptz, waiting_on_service boolean)
language sql stable security definer set search_path = '' as $$
  select j.track_id, j.status, j.created_at, j.started_at, j.finished_at,
         (j.error is not null and j.status in ('queued','failed'))
  from public.screening_jobs j
  join public.tracks t on t.id = j.track_id
  where t.owner = (select auth.uid());
$$;
revoke execute on function public.my_screening_state() from public, anon;
grant execute on function public.my_screening_state() to authenticated;

-- ============ leaving SONVORA
-- The browser deletes the files first (Storage API, owner-only policy); this removes the account,
-- and everything the artist owns cascades from it. It refuses while recordings remain, so no file is orphaned.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first' using errcode = 'insufficient_privilege'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'recordings' and (storage.foldername(name))[1] = me::text) then
    raise exception 'delete your recordings first' using errcode = 'check_violation';
  end if;
  delete from auth.users where id = me;
end $$;

revoke execute on function public.make_live(text), public.unpublish(text), public.withdraw_track(text),
  public.resubmit_track(text), public.appeal_track(text, text), public.delete_my_account() from public, anon;
grant execute on function public.make_live(text), public.unpublish(text), public.withdraw_track(text),
  public.resubmit_track(text), public.appeal_track(text, text), public.delete_my_account() to authenticated;
revoke execute on function public.stamp_stage() from public, anon, authenticated;
