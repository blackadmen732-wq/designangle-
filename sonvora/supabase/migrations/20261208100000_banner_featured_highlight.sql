-- Applied to production 2026-12-09.
-- An artist's own banner (separate from their photo), the one song they pin to their page, and the
-- part of each song they recommend (HIGHLIGHTS "Artist's pick"). Nothing here is ranked by payment.

-- 1. the banner: the artist's own picture, from their folder of the public avatars bucket only
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles drop constraint if exists profiles_banner_host;
alter table public.profiles add constraint profiles_banner_host check (banner_url is null
  or banner_url ~ '^https://papqmwzbsmssmknjkcnn\.supabase\.co/storage/v1/object/public/avatars/[0-9a-f-]{36}/banner-[A-Za-z0-9._-]+$');

-- 2. the pinned song: one of the artist's own songs, cleared if the song is deleted
alter table public.profiles add column if not exists featured_track text references public.tracks(id) on delete set null;
create or replace function public.profiles_featured_is_own() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.featured_track is not null and not exists (
    select 1 from public.tracks t where t.id = new.featured_track and t.owner = new.id) then
    raise exception 'you can only pin your own song' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists profiles_featured_is_own on public.profiles;
create trigger profiles_featured_is_own before insert or update of featured_track on public.profiles
  for each row execute function public.profiles_featured_is_own();
-- the artist edits both from their Studio
grant update (banner_url, featured_track) on public.profiles to authenticated;

-- 3. the artist's pick: where their recommended part starts, in whole seconds
alter table public.tracks add column if not exists highlight_start integer;
alter table public.tracks drop constraint if exists tracks_highlight_start;
alter table public.tracks add constraint tracks_highlight_start check (highlight_start is null
  or (highlight_start >= 0 and (duration_sec is null or highlight_start < duration_sec)));

-- the public functions return them; a pinned song shows only while it is live
drop function if exists public.public_artist(text);
create function public.public_artist(p_slug text)
returns table (artist_name text, slug text, avatar_url text, bio text, genre text, location text,
               instagram text, tiktok text, youtube text, spotify text, website text,
               live_songs bigint, downloads bigint, confirmed_videos bigint, since timestamptz,
               banner_url text, featured_track text)
language sql stable security definer set search_path = '' as $$
  select coalesce(p.artist_name, p.display_name), p.slug, p.avatar_url, p.bio, p.genre, p.location,
         p.instagram, p.tiktok, p.youtube, p.spotify, p.website,
         (select count(*) from public.tracks t where t.owner = p.id and t.status = 'live'),
         (select count(*) from public.pulse_events e join public.tracks t on t.id = e.track_id
            where e.artist_id = p.id and e.type = 'download' and t.status = 'live'),
         public.confirmed_videos(p.id),
         (select min(t.live_at) from public.tracks t where t.owner = p.id and t.status = 'live'),
         p.banner_url,
         (select t.id from public.tracks t where t.id = p.featured_track and t.status = 'live')
  from public.profiles p
  where p.slug = p_slug and exists (select 1 from public.tracks t where t.owner = p.id and t.status = 'live')
$$;

drop function if exists public.public_song(text);
create function public.public_song(p_id text)
returns table (
  id text, title text, genre text, duration_sec numeric, bpm numeric, ai_use text,
  allow_online_video boolean, allow_monetized boolean, allow_commercial boolean, live_at timestamptz,
  reviewed_at timestamptz, artist_name text, artist_slug text, instagram text, tiktok text, spotify text,
  cover_url text, avatar_url text, downloads bigint, peaks smallint[], highlight_start integer
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at, t.reviewed_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify,
         t.cover_url, p.avatar_url,
         (select count(*) from public.pulse_events e where e.track_id = t.id and e.type = 'download'),
         t.peaks, t.highlight_start
  from public.tracks t join public.profiles p on p.id = t.owner
  where t.id = p_id and t.status = 'live' and p.slug is not null
$$;

revoke execute on function public.public_song(text), public.public_artist(text) from public;
grant execute on function public.public_song(text), public.public_artist(text) to anon, authenticated;
