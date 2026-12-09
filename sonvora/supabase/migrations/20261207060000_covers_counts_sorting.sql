-- Real artwork and real numbers on public pages.
--  * covers: only artwork the artist uploads; otherwise the page shows a plain placeholder
--  * public counts: songs live, downloads (licences issued), and videos confirmed by evidence
--    (audio match, verified post, CINEVORA export) - never a reported link, never an estimate
--  * the artist sorts nothing: visitors choose latest or popular (by downloads)
--  * an artist's own insert can no longer pre-fill review fields

-- a column revoke does nothing while the table-wide grant stands: replace it with exactly the
-- columns the upload sends. status, owner and id come from defaults and the insert policy.
revoke insert on public.tracks from authenticated, anon;
grant insert (title, file_path, file_sha256, original_filename, mime, size_bytes, duration_sec, channels,
  sample_rate, bpm, musical_key, genre, writes_composition, owns_recording, ai_use, ai_use_note,
  allow_online_video, allow_monetized, allow_commercial) on public.tracks to authenticated;
-- nobody using the API needs these; TRUNCATE in particular ignores row-level security
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', r.tablename);
  end loop;
end $$;

alter table public.tracks add column if not exists cover_url text
  check (cover_url is null or cover_url ~ '^https://papqmwzbsmssmknjkcnn\.supabase\.co/storage/v1/object/public/covers/[0-9a-f-]{36}/[A-Za-z0-9._-]+$');
grant update (cover_url) on public.tracks to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers', 'covers', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
create policy "covers: artist uploads own" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "covers: artist replaces own" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "covers: artist deletes own" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "covers: artist lists own" on storage.objects for select to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- the count of confirmed videos: one per video, only with evidence that proves it
create or replace function public.confirmed_videos(p_artist uuid, p_track text default null) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(distinct (e.payload->>'platform') || ':' || (e.payload->>'videoId'))
  from public.pulse_events e
  where e.artist_id = p_artist and e.type = 'placement'
    and (p_track is null or e.track_id = p_track)
    and e.payload->>'evidence' in ('audio_match', 'owner_verified', 'cinevora')
$$;
revoke execute on function public.confirmed_videos(uuid, text) from public, anon, authenticated;

drop function if exists public.public_songs(int, text);
create function public.public_songs(p_limit int default 24, p_artist text default null, p_sort text default 'latest', p_offset int default 0)
returns table (
  id text, title text, genre text, duration_sec numeric, bpm numeric, ai_use text,
  allow_online_video boolean, allow_monetized boolean, allow_commercial boolean, live_at timestamptz,
  artist_name text, artist_slug text, instagram text, tiktok text, spotify text,
  cover_url text, downloads bigint
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify,
         t.cover_url,
         (select count(*) from public.pulse_events e where e.track_id = t.id and e.type = 'download')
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
  cover_url text, avatar_url text, downloads bigint
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.genre, t.duration_sec, t.bpm, t.ai_use,
         t.allow_online_video, t.allow_monetized, t.allow_commercial, t.live_at, t.reviewed_at,
         coalesce(p.artist_name, p.display_name), p.slug, p.instagram, p.tiktok, p.spotify,
         t.cover_url, p.avatar_url,
         (select count(*) from public.pulse_events e where e.track_id = t.id and e.type = 'download')
  from public.tracks t join public.profiles p on p.id = t.owner
  where t.id = p_id and t.status = 'live' and p.slug is not null
$$;

drop function if exists public.public_artist(text);
create function public.public_artist(p_slug text)
returns table (artist_name text, slug text, avatar_url text, bio text, genre text, location text,
               instagram text, tiktok text, youtube text, spotify text, website text,
               live_songs bigint, downloads bigint, confirmed_videos bigint, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select coalesce(p.artist_name, p.display_name), p.slug, p.avatar_url, p.bio, p.genre, p.location,
         p.instagram, p.tiktok, p.youtube, p.spotify, p.website,
         (select count(*) from public.tracks t where t.owner = p.id and t.status = 'live'),
         (select count(*) from public.pulse_events e join public.tracks t on t.id = e.track_id
            where e.artist_id = p.id and e.type = 'download' and t.status = 'live'),
         public.confirmed_videos(p.id),
         (select min(t.live_at) from public.tracks t where t.owner = p.id and t.status = 'live')
  from public.profiles p
  where p.slug = p_slug and exists (select 1 from public.tracks t where t.owner = p.id and t.status = 'live')
$$;

revoke execute on function public.public_songs(int, text, text, int), public.public_song(text), public.public_artist(text) from public;
grant execute on function public.public_songs(int, text, text, int), public.public_song(text), public.public_artist(text) to anon, authenticated;

-- leaving SONVORA: no file may be left in any of the artist's folders
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first' using errcode = 'insufficient_privilege'; end if;
  if exists (select 1 from storage.objects where bucket_id in ('recordings', 'avatars', 'covers') and (storage.foldername(name))[1] = me::text) then
    raise exception 'delete your files first' using errcode = 'check_violation';
  end if;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
