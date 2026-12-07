-- The public catalogue: what anyone may see without an account, and nothing more.
-- Only songs an artist made live. Only the fields a credit and a listener need: never the email,
-- the file path, the hash, the screening report or the reviewer's note. Audio is never on a public
-- URL: the listen edge function hands out short-lived signed links for live songs only.

-- an artist's public address, made once from their artist name when they first go live
alter table public.profiles add column if not exists slug text unique
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 60);
revoke update (slug) on public.profiles from authenticated;

create or replace function public.ensure_slug(p_owner uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare base text; candidate text; n int := 1;
begin
  select slug into candidate from public.profiles where id = p_owner;
  if candidate is not null then return candidate; end if;
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(coalesce(artist_name, display_name, '')), '[^a-z0-9]+', '-', 'g')), ''), 'artist')
    into base from public.profiles where id = p_owner;
  base := left(base, 48);
  if length(base) < 2 then base := base || '-artist'; end if;
  candidate := base;
  while exists (select 1 from public.profiles where slug = candidate) loop
    n := n + 1; candidate := base || '-' || n;
  end loop;
  update public.profiles set slug = candidate where id = p_owner;
  return candidate;
end $$;
revoke execute on function public.ensure_slug(uuid) from public, anon, authenticated;

-- going live needs at least one permission, and gives the artist a public address
create or replace function public.make_live(p_track text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.tracks;
begin
  perform public.own_track(p_track, array['approved']);
  select * into t from public.tracks where id = p_track;
  if not (t.allow_online_video or t.allow_monetized or t.allow_commercial) then
    raise exception 'Tick at least one use before making a song live' using errcode = '23514';
  end if;
  perform public.ensure_slug(t.owner);
  update public.tracks set status = 'live', publish_requested = true where id = p_track;
end $$;

-- one row per live song, shaped for listening and crediting
create or replace function public.public_songs(p_limit int default 24, p_artist text default null)
returns table (
  id text, title text, genre text, duration_sec numeric, bpm numeric, ai_use text,
  allow_online_video boolean, allow_monetized boolean, allow_commercial boolean, live_at timestamptz,
  artist_name text, artist_slug text, instagram text, tiktok text, spotify text
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify
  from public.tracks t join public.profiles p on p.id = t.owner
  where t.status = 'live' and p.slug is not null and (p_artist is null or p.slug = p_artist)
  order by t.live_at desc nulls last
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
$$;

create or replace function public.public_song(p_id text)
returns table (
  id text, title text, genre text, duration_sec numeric, bpm numeric, ai_use text,
  allow_online_video boolean, allow_monetized boolean, allow_commercial boolean, live_at timestamptz,
  reviewed_at timestamptz, artist_name text, artist_slug text, instagram text, tiktok text, spotify text
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at, t.reviewed_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify
  from public.tracks t join public.profiles p on p.id = t.owner
  where t.id = p_id and t.status = 'live' and p.slug is not null
$$;

create or replace function public.public_artist(p_slug text)
returns table (artist_name text, slug text, avatar_url text, instagram text, tiktok text, spotify text, live_songs bigint)
language sql stable security definer set search_path = '' as $$
  select coalesce(p.artist_name, p.display_name), p.slug, p.avatar_url, p.instagram, p.tiktok, p.spotify,
         (select count(*) from public.tracks t where t.owner = p.id and t.status = 'live')
  from public.profiles p
  where p.slug = p_slug and exists (select 1 from public.tracks t where t.owner = p.id and t.status = 'live')
$$;

revoke execute on function public.public_songs(int, text), public.public_song(text), public.public_artist(text) from public;
grant execute on function public.public_songs(int, text), public.public_song(text), public.public_artist(text) to anon, authenticated;
