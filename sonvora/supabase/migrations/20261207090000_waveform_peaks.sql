-- A waveform for every song: 96 loudness bars (0-100) measured on the artist's own device when the
-- file is inspected, stored with the song and returned on public pages. Only a picture of the
-- loudness, never audio; the recording itself stays private.
alter table public.tracks add column if not exists peaks smallint[]
  check (peaks is null or (cardinality(peaks) between 16 and 200 and 0 <= all(peaks) and 100 >= all(peaks) and array_ndims(peaks) = 1));
grant insert (peaks) on public.tracks to authenticated;

drop function if exists public.public_songs(int, text, text, int);
create function public.public_songs(p_limit int default 24, p_artist text default null, p_sort text default 'latest', p_offset int default 0)
returns table (
  id text, title text, genre text, duration_sec numeric, bpm numeric, ai_use text,
  allow_online_video boolean, allow_monetized boolean, allow_commercial boolean, live_at timestamptz,
  artist_name text, artist_slug text, instagram text, tiktok text, spotify text,
  cover_url text, downloads bigint, peaks smallint[]
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify,
         t.cover_url,
         (select count(*) from public.pulse_events e where e.track_id = t.id and e.type = 'download'),
         t.peaks
  from public.tracks t join public.profiles p on p.id = t.owner
  where t.status = 'live' and p.slug is not null and (p_artist is null or p.slug = p_artist)
  order by
    case when p_sort = 'popular' then (select count(*) from public.pulse_events e where e.track_id = t.id and e.type = 'download') end desc nulls last,
    t.live_at desc nulls last, t.id
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

drop function if exists public.public_song(text);
create function public.public_song(p_id text)
returns table (
  id text, title text, genre text, duration_sec numeric, bpm numeric, ai_use text,
  allow_online_video boolean, allow_monetized boolean, allow_commercial boolean, live_at timestamptz,
  reviewed_at timestamptz, artist_name text, artist_slug text, instagram text, tiktok text, spotify text,
  cover_url text, avatar_url text, downloads bigint, peaks smallint[]
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at, t.reviewed_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify,
         t.cover_url, p.avatar_url,
         (select count(*) from public.pulse_events e where e.track_id = t.id and e.type = 'download'),
         t.peaks
  from public.tracks t join public.profiles p on p.id = t.owner
  where t.id = p_id and t.status = 'live' and p.slug is not null
$$;

revoke execute on function public.public_songs(int, text, text, int), public.public_song(text) from public;
grant execute on function public.public_songs(int, text, text, int), public.public_song(text) to anon, authenticated;
