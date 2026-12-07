-- Artist profile: bio, genre, location, website; their own photo; and the database itself refuses
-- links and pictures from anywhere unexpected (the browser checked before; now the data can't lie).

alter table public.profiles
  add column if not exists bio text check (length(bio) <= 300),
  add column if not exists genre text check (length(genre) <= 40),
  add column if not exists location text check (length(location) <= 80),
  add column if not exists website text check (length(website) <= 200);

alter table public.profiles
  add constraint profiles_spotify_host check (spotify is null or spotify ~ '^https://open\.spotify\.com/[A-Za-z0-9/_?=&.-]+$'),
  add constraint profiles_website_https check (website is null or website ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(/[^\s<>"]*)?$'),
  add constraint profiles_instagram_handle check (instagram is null or instagram ~ '^@?[A-Za-z0-9._]{1,30}$'),
  add constraint profiles_tiktok_handle check (tiktok is null or tiktok ~ '^@?[A-Za-z0-9._]{1,30}$'),
  add constraint profiles_youtube_handle check (youtube is null or youtube ~ '^@?[A-Za-z0-9._-]{1,60}$'),
  -- a picture only from Google sign-in or the artist's own upload here: no tracking images on public pages
  add constraint profiles_avatar_host check (avatar_url is null
    or avatar_url ~ '^https://lh[0-9]\.googleusercontent\.com/[A-Za-z0-9/_=.-]+$'
    or avatar_url ~ '^https://papqmwzbsmssmknjkcnn\.supabase\.co/storage/v1/object/public/avatars/[0-9a-f-]{36}/[A-Za-z0-9._-]+$');

grant update (bio, genre, location, website) on public.profiles to authenticated;

-- photos: public to read (they are shown on public pages), each artist writes only their own folder
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

create policy "avatars: artist uploads own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: artist replaces own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: artist deletes own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- the artist lists their own folder (to clean up old photos and on account deletion); nobody lists others'
create policy "avatars: artist lists own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- the public artist page gets the new fields
drop function if exists public.public_artist(text);
create function public.public_artist(p_slug text)
returns table (artist_name text, slug text, avatar_url text, bio text, genre text, location text,
               instagram text, tiktok text, youtube text, spotify text, website text, live_songs bigint, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select coalesce(p.artist_name, p.display_name), p.slug, p.avatar_url, p.bio, p.genre, p.location,
         p.instagram, p.tiktok, p.youtube, p.spotify, p.website,
         (select count(*) from public.tracks t where t.owner = p.id and t.status = 'live'),
         (select min(t.reviewed_at) from public.tracks t where t.owner = p.id and t.status = 'live')
  from public.profiles p
  where p.slug = p_slug and exists (select 1 from public.tracks t where t.owner = p.id and t.status = 'live')
$$;
revoke execute on function public.public_artist(text) from public;
grant execute on function public.public_artist(text) to anon, authenticated;

-- leaving SONVORA: refuse while any file of the artist's remains, in either bucket
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first' using errcode = 'insufficient_privilege'; end if;
  if exists (select 1 from storage.objects where bucket_id in ('recordings', 'avatars') and (storage.foldername(name))[1] = me::text) then
    raise exception 'delete your files first' using errcode = 'check_violation';
  end if;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- sign-up never fails on what a provider or the early-access form gave us: anything that would break
-- a rule above is left out (the artist can add it in Settings) instead of blocking the account
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  nm text := left(btrim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), 80);
  av text := coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture');
begin
  if av is not null and av !~ '^https://lh[0-9]\.googleusercontent\.com/[A-Za-z0-9/_=.-]+$' then av := null; end if;
  insert into public.profiles (id, email, display_name, artist_name, avatar_url)
  values (new.id, new.email, nullif(nm, ''), nullif(nm, ''), av);
  -- someone who joined the early-access list keeps the artist name and handle they gave
  update public.profiles p set
    artist_name = coalesce(p.artist_name, left(btrim(w.artist_name), 80)),
    instagram = coalesce(p.instagram, case when w.handle ~ '^@?[A-Za-z0-9._]{1,30}$' then w.handle end)
  from public.waitlist w
  where p.id = new.id and w.role = 'artist' and lower(w.email) = lower(new.email);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
