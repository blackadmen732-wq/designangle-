-- SESSIONS: collaborations, built on what already exists. DRAFT: not applied to production.
-- Same accounts, same private `recordings` bucket (the artist's own folder), same reviewers.
-- A collaboration's progress is kept apart from screening (tracks.status) and from public visibility:
-- nothing here makes a song public. Publishing later goes through the normal Studio flow, using the
-- recording already sent, so nothing is uploaded twice. The artist keeps every right in their music.

create table public.collaborations (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  artist_name text not null check (length(artist_name) between 1 and 80),
  title text not null check (length(title) between 1 and 120),
  contact_email text check (length(contact_email) <= 200),
  links text check (length(links) <= 400),            -- Instagram, SoundCloud: whatever the artist chose to share
  about text check (length(about) <= 2000),
  file_path text not null,
  file_sha256 text check (file_sha256 ~ '^[0-9a-f]{64}$'),
  original_filename text check (length(original_filename) <= 255),
  mime text,
  size_bytes bigint check (size_bytes > 0 and size_bytes <= 52428800),
  duration_sec numeric(8,2) check (duration_sec > 0 and duration_sec < 3600),
  stage text not null default 'received'
    check (stage in ('received','creative_review','production','final_approval','released','closed')),
  release_date date,
  track_id text references public.tracks(id) on delete set null,   -- set once the artist publishes it
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index collaborations_owner on public.collaborations (owner, created_at desc);
create index collaborations_stage on public.collaborations (stage, updated_at);
alter table public.collaborations enable row level security;

create policy "collaborations: own" on public.collaborations for select to authenticated
  using (owner = (select auth.uid()));
create policy "collaborations: team" on public.collaborations for select to authenticated
  using (public.is_reviewer());
create policy "collaborations: send" on public.collaborations for insert to authenticated
  with check (owner = (select auth.uid()) and stage = 'received' and track_id is null and release_date is null
              and file_path like (select auth.uid())::text || '/%');
-- nobody edits a collaboration directly; every change goes through the functions below, which log it
revoke update, delete on public.collaborations from authenticated, anon;
grant select, insert on public.collaborations to authenticated;

-- the conversation: feedback, updated recordings, previews, release dates, stage changes. Append-only.
create table public.collab_notes (
  id bigint generated always as identity primary key,
  collab_id uuid not null references public.collaborations(id) on delete cascade,
  author uuid references public.profiles(id) on delete set null,
  from_team boolean not null,
  kind text not null check (kind in ('message','recording','preview','release_date','stage')),
  body text check (length(body) <= 2000),
  file_path text,
  link text check (link ~ '^https://' and length(link) <= 500),
  created_at timestamptz not null default now()
);
create index collab_notes_collab on public.collab_notes (collab_id, created_at);
alter table public.collab_notes enable row level security;
create policy "collab notes: read" on public.collab_notes for select to authenticated
  using (public.is_reviewer() or exists (select 1 from public.collaborations c where c.id = collab_id and c.owner = (select auth.uid())));
revoke insert, update, delete on public.collab_notes from authenticated, anon;
grant select on public.collab_notes to authenticated;

-- write a note: the artist (messages, updated recordings from their own folder) or the team (messages, preview links)
create or replace function public.collab_note(p_collab uuid, p_body text, p_file_path text default null, p_link text default null)
returns public.collab_notes language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c public.collaborations; team boolean; n public.collab_notes; k text;
begin
  select * into c from public.collaborations where id = p_collab;
  if c.id is null then raise exception 'not found' using errcode = 'no_data_found'; end if;
  team := c.owner <> me;
  if team and not public.is_reviewer() then raise exception 'not yours' using errcode = 'insufficient_privilege'; end if;
  if p_file_path is not null and (team or p_file_path not like me::text || '/%') then
    raise exception 'recordings come from the artist''s own folder' using errcode = 'insufficient_privilege';
  end if;
  if p_link is not null and not team then raise exception 'previews come from the team' using errcode = 'insufficient_privilege'; end if;
  if coalesce(length(trim(p_body)), 0) = 0 and p_file_path is null and p_link is null then raise exception 'empty note' using errcode = 'check_violation'; end if;
  k := case when p_file_path is not null then 'recording' when p_link is not null then 'preview' else 'message' end;
  insert into public.collab_notes (collab_id, author, from_team, kind, body, file_path, link)
    values (p_collab, me, team, k, nullif(trim(p_body), ''), p_file_path, p_link) returning * into n;
  update public.collaborations set updated_at = now() where id = p_collab;
  return n;
end $$;

-- the team moves a collaboration along, optionally with a note the artist sees
create or replace function public.collab_set_stage(p_collab uuid, p_stage text, p_note text default null)
returns public.collaborations language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  if not public.is_reviewer() then raise exception 'reviewers only' using errcode = 'insufficient_privilege'; end if;
  update public.collaborations set stage = p_stage, updated_at = now() where id = p_collab returning * into c;
  if c.id is null then raise exception 'not found' using errcode = 'no_data_found'; end if;
  insert into public.collab_notes (collab_id, author, from_team, kind, body) values (p_collab, auth.uid(), true, 'stage', p_stage);
  if nullif(trim(p_note), '') is not null then
    insert into public.collab_notes (collab_id, author, from_team, kind, body) values (p_collab, auth.uid(), true, 'message', trim(p_note));
  end if;
  return c;
end $$;

-- the team proposes a release date (or clears it)
create or replace function public.collab_set_release(p_collab uuid, p_date date)
returns public.collaborations language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  if not public.is_reviewer() then raise exception 'reviewers only' using errcode = 'insufficient_privilege'; end if;
  update public.collaborations set release_date = p_date, updated_at = now() where id = p_collab returning * into c;
  if c.id is null then raise exception 'not found' using errcode = 'no_data_found'; end if;
  insert into public.collab_notes (collab_id, author, from_team, kind, body)
    values (p_collab, auth.uid(), true, 'release_date', coalesce(to_char(p_date, 'YYYY-MM-DD'), 'cleared'));
  return c;
end $$;

-- the artist withdraws, or links the song they published through the normal Studio flow
create or replace function public.collab_withdraw(p_collab uuid) returns public.collaborations
language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  update public.collaborations set stage = 'closed', updated_at = now() where id = p_collab and owner = auth.uid() returning * into c;
  if c.id is null then raise exception 'not found' using errcode = 'no_data_found'; end if;
  insert into public.collab_notes (collab_id, author, from_team, kind, body) values (p_collab, auth.uid(), false, 'stage', 'closed');
  return c;
end $$;

create or replace function public.collab_link_track(p_collab uuid, p_track text) returns public.collaborations
language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  if not exists (select 1 from public.tracks t where t.id = p_track and t.owner = auth.uid()) then
    raise exception 'not your song' using errcode = 'insufficient_privilege';
  end if;
  update public.collaborations set track_id = p_track, updated_at = now() where id = p_collab and owner = auth.uid() returning * into c;
  if c.id is null then raise exception 'not found' using errcode = 'no_data_found'; end if;
  return c;
end $$;

revoke execute on function public.collab_note(uuid, text, text, text), public.collab_set_stage(uuid, text, text),
  public.collab_set_release(uuid, date), public.collab_withdraw(uuid), public.collab_link_track(uuid, text) from public, anon;
grant execute on function public.collab_note(uuid, text, text, text), public.collab_set_stage(uuid, text, text),
  public.collab_set_release(uuid, date), public.collab_withdraw(uuid), public.collab_link_track(uuid, text) to authenticated;
