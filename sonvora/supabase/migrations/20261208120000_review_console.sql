-- DRAFT: not applied. For the owner to review and apply.
-- The review screen (studio/review.html): the people who approve songs, the evidence they see, and the
-- record of every decision. People decide; VERISOUND's report is evidence shown to them, never a verdict.
-- A reviewer is added by the owner in the console:  insert into public.reviewers (user_id) values ('<uuid>');

create table public.reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.reviewers enable row level security;
revoke all on public.reviewers from anon, authenticated;

create or replace function public.is_reviewer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.reviewers r where r.user_id = (select auth.uid()));
$$;
revoke execute on function public.is_reviewer() from public, anon;
grant execute on function public.is_reviewer() to authenticated;

-- every decision, who made it and why; never edited or deleted from the screen
create table public.review_log (
  id bigint generated always as identity primary key,
  track_id text references public.tracks(id) on delete set null,
  appeal_id bigint references public.appeals(id) on delete set null,
  reviewer uuid references auth.users(id) on delete set null,
  decision text not null check (decision in ('approved', 'changes_requested', 'declined', 'upheld', 'overturned')),
  note text check (length(note) <= 2000),
  evidence_band text,
  at timestamptz not null default now()
);
alter table public.review_log enable row level security;
revoke all on public.review_log from anon, authenticated;

-- reviewers may listen to a recording waiting for them (a signed link made in the browser)
create policy "reviewers: listen" on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and public.is_reviewer());

-- the queue: songs waiting for a person, oldest first, with what the artist declared and a summary of
-- the screening evidence (the band and label VERISOUND gave, or why it gave none). Never the raw report.
create or replace function public.review_queue()
returns table (id text, title text, artist_name text, artist_slug text, genre text, bpm numeric, duration_sec numeric,
               file_path text, created_at timestamptz, status text, writes_composition boolean, owns_recording boolean,
               ai_use text, ai_use_note text, allow_online_video boolean, allow_monetized boolean, allow_commercial boolean,
               screening_status text, evidence_band text, evidence_label text, evidence_reason text, engine_version text,
               resubmitted boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_reviewer() then raise exception 'reviewers only' using errcode = 'insufficient_privilege'; end if;
  return query
  select t.id, t.title, coalesce(p.artist_name, p.display_name), p.slug, t.genre, t.bpm, t.duration_sec,
         t.file_path, t.created_at, t.status, t.writes_composition, t.owns_recording, t.ai_use, t.ai_use_note,
         t.allow_online_video, t.allow_monetized, t.allow_commercial,
         j.status, j.report #>> '{screening,scale,band}', j.report #>> '{screening,label}', j.report #>> '{screening,reason}', j.engine_version,
         (t.reviewer_note is not null)
  from public.tracks t
  join public.profiles p on p.id = t.owner
  left join public.screening_jobs j on j.track_id = t.id
  -- in_review: screened (or resubmitted); submitted with a failed job: screening could not run, a person decides
  where t.status = 'in_review' or (t.status = 'submitted' and j.status = 'failed')
  order by t.created_at;
end $$;
revoke execute on function public.review_queue() from public, anon;
grant execute on function public.review_queue() to authenticated;

create or replace function public.review_decide(p_track text, p_decision text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.tracks; band text;
begin
  if not public.is_reviewer() then raise exception 'reviewers only' using errcode = 'insufficient_privilege'; end if;
  if p_decision not in ('approved', 'changes_requested', 'declined') then raise exception 'unknown decision' using errcode = 'check_violation'; end if;
  -- the artist is always told why, in a person's words
  if p_decision <> 'approved' and length(btrim(coalesce(p_note, ''))) < 10 then
    raise exception 'say why, in at least a sentence' using errcode = 'check_violation';
  end if;
  select * into t from public.tracks where id = p_track for update;
  if t.id is null then raise exception 'no such song' using errcode = 'no_data_found'; end if;
  if not (t.status = 'in_review' or (t.status = 'submitted' and exists (select 1 from public.screening_jobs j where j.track_id = t.id and j.status = 'failed'))) then
    raise exception 'this song is not waiting for review (it is %)', t.status using errcode = 'check_violation';
  end if;
  select j.report #>> '{screening,scale,band}' into band from public.screening_jobs j where j.track_id = t.id;
  update public.tracks set status = p_decision, reviewer_note = nullif(btrim(coalesce(p_note, '')), '') where id = p_track;
  insert into public.review_log (track_id, reviewer, decision, note, evidence_band)
    values (p_track, auth.uid(), p_decision, nullif(btrim(coalesce(p_note, '')), ''), band);
end $$;
revoke execute on function public.review_decide(text, text, text) from public, anon;
grant execute on function public.review_decide(text, text, text) to authenticated;

-- appeals: the artist's message, the decision they are appealing, and a person's answer
create or replace function public.review_appeals()
returns table (appeal_id bigint, track_id text, title text, artist_name text, message text, created_at timestamptz,
               declined_note text, declined_at timestamptz, file_path text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_reviewer() then raise exception 'reviewers only' using errcode = 'insufficient_privilege'; end if;
  return query
  select a.id, t.id, t.title, coalesce(p.artist_name, p.display_name), a.message, a.created_at, t.reviewer_note, t.reviewed_at, t.file_path
  from public.appeals a join public.tracks t on t.id = a.track_id join public.profiles p on p.id = t.owner
  where a.status = 'open' order by a.created_at;
end $$;
revoke execute on function public.review_appeals() from public, anon;
grant execute on function public.review_appeals() to authenticated;

create or replace function public.review_appeal_decide(p_appeal bigint, p_outcome text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.appeals;
begin
  if not public.is_reviewer() then raise exception 'reviewers only' using errcode = 'insufficient_privilege'; end if;
  if p_outcome not in ('upheld', 'overturned') then raise exception 'unknown outcome' using errcode = 'check_violation'; end if;
  if length(btrim(coalesce(p_note, ''))) < 10 then raise exception 'say why, in at least a sentence' using errcode = 'check_violation'; end if;
  select * into a from public.appeals where id = p_appeal for update;
  if a.id is null or a.status <> 'open' then raise exception 'this appeal is not open' using errcode = 'check_violation'; end if;
  update public.appeals set status = p_outcome, decided_at = now() where id = p_appeal;
  -- overturned: the song is approved and the artist chooses when it goes live; upheld: the new reason is shown
  if p_outcome = 'overturned' then
    update public.tracks set status = 'approved', reviewer_note = btrim(p_note) where id = a.track_id;
  else
    update public.tracks set reviewer_note = btrim(p_note) where id = a.track_id;
  end if;
  insert into public.review_log (track_id, appeal_id, reviewer, decision, note) values (a.track_id, a.id, auth.uid(), p_outcome, btrim(p_note));
end $$;
revoke execute on function public.review_appeal_decide(bigint, text, text) from public, anon;
grant execute on function public.review_appeal_decide(bigint, text, text) to authenticated;

-- the artist's pick for HIGHLIGHTS: the artist may set it on their own song (20261208100000 adds the column)
grant update (highlight_start) on public.tracks to authenticated;
