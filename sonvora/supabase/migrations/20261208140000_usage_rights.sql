-- SONVORA Usage Rights (DRAFT: written and tested on a local copy, not applied; the owner applies it).
--
-- Each recording says which uses creators may make of it. The three original permissions keep their
-- columns and meaning for licences already issued:
--   allow_online_video  social media videos (YouTube, Instagram, TikTok)
--   allow_monetized     content that earns money for its creator
--   allow_commercial    advertising, brand campaigns and paid client work
-- and five are added, all off until the artist ticks them (nothing is granted on the artist's behalf):
--   allow_film          films and animations
--   allow_games         games and interactive experiences
--   allow_ai_assisted   AI tools that edit, cut or sync the music to picture
--   allow_ai_visuals    projects with AI-generated imagery
--   allow_modifications remixes, speed changes and other changes to the audio
--
-- Never grantable through SONVORA, so there is no column for them: AI model training, voice cloning,
-- and re-uploading or selling the recording on its own. Credit to the artist and to SONVORA is
-- required on every licence SONVORA issues and cannot be switched off; the artist accepts that per
-- song (attribution_terms, the version of the terms they accepted) before it can go live.
--
-- An artist's defaults (profiles.default_uses) only fill in the form for a new upload. Changing them
-- never changes a song already uploaded, and no change to a song rewrites a licence already issued:
-- each download keeps the terms it was given (pulse_events.payload.terms).

alter table public.tracks
  add column if not exists allow_film boolean not null default false,
  add column if not exists allow_games boolean not null default false,
  add column if not exists allow_ai_assisted boolean not null default false,
  add column if not exists allow_ai_visuals boolean not null default false,
  add column if not exists allow_modifications boolean not null default false,
  add column if not exists attribution_terms text check (attribution_terms is null or attribution_terms ~ '^[a-z0-9.-]{1,40}$');

grant insert (allow_film, allow_games, allow_ai_assisted, allow_ai_visuals, allow_modifications, attribution_terms) on public.tracks to authenticated;
grant update (allow_film, allow_games, allow_ai_assisted, allow_ai_visuals, allow_modifications, attribution_terms) on public.tracks to authenticated;

alter table public.profiles
  add column if not exists default_uses text[] not null default '{}'
  check (default_uses <@ array['online_video', 'film', 'games', 'monetized', 'commercial', 'ai_assisted', 'ai_visuals', 'modifications']::text[]);
grant update (default_uses) on public.profiles to authenticated;

-- going live needs at least one permitted use and the accepted credit terms
create or replace function public.make_live(p_track text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.tracks;
begin
  perform public.own_track(p_track, array['approved']);
  select * into t from public.tracks where id = p_track;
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

-- the public catalogue, with every permission, so pages and filters show exactly what is allowed
drop function if exists public.public_songs(int, text, text, int);
create function public.public_songs(p_limit int default 24, p_artist text default null, p_sort text default 'latest', p_offset int default 0)
returns table (
  id text, title text, genre text, duration_sec numeric, bpm numeric, ai_use text,
  allow_online_video boolean, allow_monetized boolean, allow_commercial boolean, live_at timestamptz,
  artist_name text, artist_slug text, instagram text, tiktok text, spotify text,
  cover_url text, downloads bigint, peaks smallint[],
  allow_film boolean, allow_games boolean, allow_ai_assisted boolean, allow_ai_visuals boolean, allow_modifications boolean, youtube text
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify,
         t.cover_url,
         (select count(*) from public.pulse_events e where e.track_id = t.id and e.type = 'download'),
         t.peaks,
         t.allow_film, t.allow_games, t.allow_ai_assisted, t.allow_ai_visuals, t.allow_modifications, p.youtube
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
  cover_url text, avatar_url text, downloads bigint, peaks smallint[], highlight_start integer,
  allow_film boolean, allow_games boolean, allow_ai_assisted boolean, allow_ai_visuals boolean, allow_modifications boolean, youtube text
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at, t.reviewed_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify,
         t.cover_url, p.avatar_url,
         (select count(*) from public.pulse_events e where e.track_id = t.id and e.type = 'download'),
         t.peaks, t.highlight_start,
         t.allow_film, t.allow_games, t.allow_ai_assisted, t.allow_ai_visuals, t.allow_modifications, p.youtube
  from public.tracks t join public.profiles p on p.id = t.owner
  where t.id = p_id and t.status = 'live' and p.slug is not null
$$;

revoke execute on function public.public_songs(int, text, text, int), public.public_song(text) from public;
grant execute on function public.public_songs(int, text, text, int), public.public_song(text) to anon, authenticated;
