-- ============ early access (written only by the join edge function)
create table public.waitlist (
  id bigint generated always as identity primary key,
  role text not null check (role in ('artist','creator')),
  email text not null check (length(email) between 3 and 120 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  artist_name text check (length(artist_name) <= 80),
  handle text check (length(handle) <= 40),
  song text check (length(song) <= 80),
  rights_confirmed boolean not null default false,
  privacy_consent_at timestamptz not null,
  privacy_version text not null,
  submissions int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (role = 'creator' or (artist_name is not null and rights_confirmed))
);
create unique index waitlist_role_email on public.waitlist (role, lower(email));
alter table public.waitlist enable row level security;

create table public.rate_limits (
  bucket text not null,
  at timestamptz not null default now()
);
create index rate_limits_bucket_at on public.rate_limits (bucket, at);
alter table public.rate_limits enable row level security;

-- ============ accounts
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text check (length(display_name) <= 80),
  artist_name text check (length(artist_name) <= 80),
  avatar_url text,
  instagram text check (length(instagram) <= 40),
  tiktok text check (length(tiktok) <= 40),
  youtube text check (length(youtube) <= 80),
  spotify text check (length(spotify) <= 200),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update (id, email, created_at) on public.profiles from authenticated;

-- fill the profile from what the login provider already gave us
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, display_name, artist_name, avatar_url)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  );
  -- someone who joined the early-access list keeps the artist name they gave
  update public.profiles p set artist_name = coalesce(p.artist_name, w.artist_name),
    instagram = coalesce(p.instagram, case when w.handle is not null then w.handle end)
  from public.waitlist w
  where p.id = new.id and w.role = 'artist' and lower(w.email) = lower(new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ============ music
create sequence public.track_number start 4821;
create table public.tracks (
  id text primary key default 'SON-' || lpad(nextval('public.track_number')::text, 5, '0'),
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  file_path text not null,
  file_sha256 text check (file_sha256 ~ '^[0-9a-f]{64}$'),
  original_filename text check (length(original_filename) <= 255),
  mime text,
  size_bytes bigint check (size_bytes > 0 and size_bytes <= 52428800),
  duration_sec numeric(8,2) check (duration_sec > 0 and duration_sec < 3600),
  sample_rate int,
  channels smallint,
  bpm numeric(5,1),
  musical_key text,
  genre text check (length(genre) <= 40),
  -- the artist's own declarations, never preselected
  writes_composition boolean not null,
  owns_recording boolean not null,
  ai_use text not null check (ai_use in ('none','assisted','generated')),
  ai_use_note text check (length(ai_use_note) <= 500),
  -- permitted uses for creators
  allow_online_video boolean not null default false,
  allow_monetized boolean not null default false,
  allow_commercial boolean not null default false,
  attribution_required boolean not null default true,
  publish_requested boolean not null default false,
  status text not null default 'submitted' check (status in ('submitted','screening','in_review','approved','changes_requested','withdrawn')),
  declared_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner, file_sha256)
);
alter table public.tracks enable row level security;
create policy "own tracks: read" on public.tracks for select to authenticated using (owner = (select auth.uid()));
create policy "own tracks: add" on public.tracks for insert to authenticated
  with check (owner = (select auth.uid()) and status = 'submitted' and file_path like (select auth.uid())::text || '/%');
create policy "own tracks: edit" on public.tracks for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
-- the artist may change their details and permissions, never the review status or the file
revoke update on public.tracks from authenticated;
grant update (title, genre, bpm, musical_key, allow_online_video, allow_monetized, allow_commercial, publish_requested, ai_use_note) on public.tracks to authenticated;

-- ============ screening (VERISOUND). The artist sees the state, never the private evidence.
create table public.screening_jobs (
  id bigint generated always as identity primary key,
  track_id text not null unique references public.tracks(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  attempts int not null default 0,
  engine_version text,
  report jsonb,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
alter table public.screening_jobs enable row level security;
create policy "own screening: read" on public.screening_jobs for select to authenticated
  using (exists (select 1 from public.tracks t where t.id = track_id and t.owner = (select auth.uid())));
revoke select on public.screening_jobs from authenticated, anon;
grant select (id, track_id, status, created_at, started_at, finished_at) on public.screening_jobs to authenticated;

create or replace function public.queue_screening() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.screening_jobs (track_id) values (new.id);
  return new;
end $$;
create trigger on_track_submitted after insert on public.tracks for each row execute function public.queue_screening();

-- a VERISOUND worker takes the oldest queued job; two workers never take the same one
create or replace function public.claim_screening_job() returns table (job_id bigint, track_id text, file_path text, file_sha256 text)
language sql security definer set search_path = '' as $$
  update public.screening_jobs j set status = 'running', started_at = now(), attempts = attempts + 1
  where j.id = (select id from public.screening_jobs where status = 'queued' order by created_at for update skip locked limit 1)
  returning j.id, j.track_id, (select file_path from public.tracks t where t.id = j.track_id), (select file_sha256 from public.tracks t where t.id = j.track_id);
$$;
revoke execute on function public.claim_screening_job() from public, anon, authenticated;

-- ============ PULSE events (written by the server; an artist reads their own)
create table public.pulse_events (
  id bigint generated always as identity primary key,
  artist_id uuid not null references public.profiles(id) on delete cascade,
  track_id text references public.tracks(id) on delete set null,
  type text not null check (type in ('download','export','placement','snapshot','referral','visit','followers')),
  at timestamptz not null default now(),
  payload jsonb not null default '{}',
  dedupe_key text unique
);
create index pulse_events_artist_at on public.pulse_events (artist_id, at);
alter table public.pulse_events enable row level security;
create policy "own events: read" on public.pulse_events for select to authenticated using (artist_id = (select auth.uid()));

-- keep updated_at honest
create or replace function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger touch_profiles before update on public.profiles for each row execute function public.touch();
create trigger touch_tracks before update on public.tracks for each row execute function public.touch();
create trigger touch_waitlist before update on public.waitlist for each row execute function public.touch();
