-- TRACE recording history (DRAFT: tested on a local copy, not applied; the owner applies it).
--
-- Every recording gets an append-only history, like a commit log: when SONVORA received it (the
-- database's own clock, UTC), the exact file (SHA-256), who submitted it, what they declared, and
-- every later change to its permissions, credit terms, details and status. Entries are written by
-- the database itself (triggers), never by the artist, and cannot be edited. Each entry carries the
-- hash of the one before it, so a removed or altered entry breaks the chain and shows.
--
-- What this is not: proof of authorship. The first upload is evidence, nothing more; someone can
-- upload a stolen recording first. A copy of the same file from another account is flagged for a
-- person to review, with both histories kept; nothing is decided automatically. Only identical files
-- are recognised here; re-encoded or edited copies need an acoustic fingerprint (not built yet).
--
-- Open (see artist-agreement.html): whether history should outlive a deleted account for disputes.
-- Today it follows the privacy notice: deleting a song or account deletes its history too.

create table if not exists public.trace_events (
  id bigserial primary key,
  track_id text not null references public.tracks(id) on delete cascade,
  owner uuid not null,
  kind text not null check (kind in ('submitted', 'permissions', 'credit_terms', 'details', 'status', 'cover')),
  at timestamptz not null default clock_timestamp(),
  data jsonb not null default '{}',
  prev_hash text,
  hash text not null
);
create index if not exists trace_events_track on public.trace_events (track_id, id);
alter table public.trace_events enable row level security;
revoke all on public.trace_events from public, anon, authenticated;
grant select on public.trace_events to authenticated;
drop policy if exists "artists: own history" on public.trace_events;
create policy "artists: own history" on public.trace_events for select to authenticated using (owner = auth.uid());

-- history is never edited
create or replace function public.trace_no_edit() returns trigger language plpgsql as $$
begin raise exception 'TRACE history cannot be changed' using errcode = '42501'; end $$;
drop trigger if exists trace_no_edit on public.trace_events;
create trigger trace_no_edit before update on public.trace_events for each row execute function public.trace_no_edit();

-- append one entry, chained to the previous one for the same recording
-- hash = sha256( prev_hash | track | kind | at (UTC, microseconds) | data as text ): anyone holding the
-- exported history can recompute the chain (studio/trace.js does)
create or replace function public.trace_append(p_track text, p_owner uuid, p_kind text, p_data jsonb, p_at timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
declare prev text; now_ timestamptz := coalesce(p_at, clock_timestamp());
begin
  select e.hash into prev from public.trace_events e where e.track_id = p_track order by e.id desc limit 1;
  insert into public.trace_events (track_id, owner, kind, at, data, prev_hash, hash)
  values (p_track, p_owner, p_kind, now_, p_data, prev,
          encode(sha256(convert_to(coalesce(prev, '') || '|' || p_track || '|' || p_kind || '|' ||
                 to_char(now_ at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || '|' || p_data::text, 'UTF8')), 'hex'));
end $$;
revoke execute on function public.trace_append(text, uuid, text, jsonb, timestamptz) from public, anon, authenticated;

-- the permissions as one object, so a change is recorded with its before and after
create or replace function public.trace_uses(t public.tracks) returns jsonb language sql immutable set search_path = '' as $$
  select (to_jsonb(t) - array(select k from jsonb_object_keys(to_jsonb(t)) k where k not like 'allow\_%'));
$$;

-- copies of the same file submitted by different accounts: kept for a reviewer, never decided here
create table if not exists public.trace_matches (
  id bigserial primary key,
  track_id text not null references public.tracks(id) on delete cascade,
  earlier_track_id text not null references public.tracks(id) on delete cascade,
  kind text not null default 'identical_file' check (kind in ('identical_file')),
  found_at timestamptz not null default clock_timestamp(),
  status text not null default 'open' check (status in ('open', 'cleared', 'upheld')),
  unique (track_id, earlier_track_id)
);
alter table public.trace_matches enable row level security;
revoke all on public.trace_matches from public, anon, authenticated;

create or replace function public.trace_on_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.trace_append(new.id, new.owner, 'submitted', jsonb_build_object(
    'title', new.title, 'sha256', new.file_sha256, 'filename', new.original_filename, 'size_bytes', new.size_bytes,
    'duration_sec', new.duration_sec, 'writes_composition', new.writes_composition, 'owns_recording', new.owns_recording,
    'ai_use', new.ai_use, 'uses', public.trace_uses(new), 'credit_terms', to_jsonb(new) -> 'attribution_terms'));
  if new.file_sha256 is not null then
    insert into public.trace_matches (track_id, earlier_track_id)
    select new.id, t.id from public.tracks t
     where t.file_sha256 = new.file_sha256 and t.owner <> new.owner and t.id <> new.id
    on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists trace_on_insert on public.tracks;
create trigger trace_on_insert after insert on public.tracks for each row execute function public.trace_on_insert();

create or replace function public.trace_on_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.trace_uses(new) is distinct from public.trace_uses(old) then
    perform public.trace_append(new.id, new.owner, 'permissions', jsonb_build_object('before', public.trace_uses(old), 'after', public.trace_uses(new)));
  end if;
  if (to_jsonb(new) -> 'attribution_terms') is distinct from (to_jsonb(old) -> 'attribution_terms') then
    perform public.trace_append(new.id, new.owner, 'credit_terms', jsonb_build_object('accepted', to_jsonb(new) -> 'attribution_terms'));
  end if;
  if new.title is distinct from old.title or new.genre is distinct from old.genre then
    perform public.trace_append(new.id, new.owner, 'details', jsonb_build_object('title', new.title, 'genre', new.genre));
  end if;
  if new.status is distinct from old.status then
    perform public.trace_append(new.id, new.owner, 'status', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  if new.cover_url is distinct from old.cover_url then
    perform public.trace_append(new.id, new.owner, 'cover', jsonb_build_object('changed', true));
  end if;
  return new;
end $$;
drop trigger if exists trace_on_update on public.tracks;
create trigger trace_on_update after update on public.tracks for each row execute function public.trace_on_update();

-- songs already uploaded before this update get their history started now, marked as backfilled
do $$ declare t public.tracks; begin
  for t in select * from public.tracks x where not exists (select 1 from public.trace_events e where e.track_id = x.id) order by x.created_at loop
    perform public.trace_append(t.id, t.owner, 'submitted', jsonb_build_object('title', t.title, 'sha256', t.file_sha256, 'filename', t.original_filename,
      'size_bytes', t.size_bytes, 'duration_sec', t.duration_sec, 'writes_composition', t.writes_composition, 'owns_recording', t.owns_recording,
      'ai_use', t.ai_use, 'uses', public.trace_uses(t), 'backfilled', true), t.created_at);
  end loop;
end $$;

-- reviewers see open copies next to the song they are deciding (review_console.sql)
create or replace function public.review_matches() returns table (track_id text, earlier_track_id text, earlier_title text,
  earlier_artist text, earlier_received timestamptz, received timestamptz, found_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_reviewer() then raise exception 'reviewers only' using errcode = 'insufficient_privilege'; end if;
  return query
  select m.track_id, m.earlier_track_id, e.title, coalesce(p.artist_name, p.display_name), e.created_at, t.created_at, m.found_at
  from public.trace_matches m join public.tracks t on t.id = m.track_id join public.tracks e on e.id = m.earlier_track_id
  join public.profiles p on p.id = e.owner
  where m.status = 'open' order by m.found_at;
end $$;
revoke execute on function public.review_matches() from public, anon;
grant execute on function public.review_matches() to authenticated;

-- recompute a recording's chain from the stored entries: intact means no entry was removed or altered
create or replace function public.trace_verify(p_track text) returns table (entries int, intact boolean)
language plpgsql stable security definer set search_path = '' as $$
declare e record; prev text := null; ok boolean := true; n int := 0;
begin
  if not exists (select 1 from public.tracks t where t.id = p_track and (t.owner = auth.uid() or public.is_reviewer())) then
    raise exception 'not yours' using errcode = 'insufficient_privilege';
  end if;
  for e in select * from public.trace_events x where x.track_id = p_track order by x.id loop
    n := n + 1;
    if e.prev_hash is distinct from prev or e.hash <> encode(sha256(convert_to(coalesce(prev, '') || '|' || e.track_id || '|' || e.kind || '|' ||
         to_char(e.at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || '|' || e.data::text, 'UTF8')), 'hex') then ok := false; end if;
    prev := e.hash;
  end loop;
  return query select n, ok;
end $$;
revoke execute on function public.trace_verify(text) from public, anon;
grant execute on function public.trace_verify(text) to authenticated;
