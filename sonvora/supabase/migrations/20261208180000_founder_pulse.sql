-- PULSE for the founder: platform-wide numbers, counted from what the platform recorded. Applied to production 2026-12-09.
-- Only counts, never who. Nothing is estimated: anonymous visitors are not counted here at all, and a
-- number the platform does not record (a video's views before it was linked, say) is simply absent.
-- Founders are added by the owner in the database, like reviewers:
--   insert into public.founders (user_id) select id from auth.users where email = '<owner email>';

create table public.founders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.founders enable row level security;
revoke all on public.founders from anon, authenticated;

create or replace function public.is_founder() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.founders where user_id = auth.uid());
$$;
revoke execute on function public.is_founder() from public, anon;
grant execute on function public.is_founder() to authenticated;

-- launch: 1 January 2027. A Founding Artist 2027 is an artist with a song live during 2027 (the first year).
create or replace function public.founding_artist(p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tracks t where t.owner = p_owner and t.live_at is not null
                 and t.live_at < timestamptz '2028-01-01 00:00:00+00');
$$;
revoke execute on function public.founding_artist(uuid) from public, anon;
grant execute on function public.founding_artist(uuid) to authenticated;

-- the dashboard: totals for a period, and a month-by-month series for the period's year(s)
create or replace function public.founder_stats(p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  select jsonb_build_object(
    'from', p_from, 'to', p_to,
    'registrations', (select count(*) from public.profiles where created_at >= p_from and created_at < p_to),
    'registrations_total', (select count(*) from public.profiles),
    'artists_active', (select count(distinct owner) from public.tracks
                       where created_at >= p_from and created_at < p_to or (status = 'live' and live_at < p_to)),
    'songs_submitted', (select count(*) from public.tracks where created_at >= p_from and created_at < p_to),
    'songs_published', (select count(*) from public.tracks where live_at >= p_from and live_at < p_to),
    'songs_live', (select count(*) from public.tracks where status = 'live'),
    'downloads', (select count(*) from public.pulse_events where type = 'download' and at >= p_from and at < p_to),
    'placements_verified', (select count(distinct payload->>'platform' || ':' || (payload->>'videoId')) from public.pulse_events
                            where type = 'placement' and at >= p_from and at < p_to
                              and payload->>'evidence' in ('audio_match', 'owner_verified', 'cinevora')),
    'placements_reported', (select count(distinct payload->>'platform' || ':' || (payload->>'videoId')) from public.pulse_events
                            where type = 'placement' and at >= p_from and at < p_to and payload->>'evidence' = 'reported'),
    'cinevora_seen', (select count(*) from public.cinevora_funnel where stage = 'seen' and at >= p_from and at < p_to),
    'cinevora_clicks', (select count(*) from public.cinevora_funnel where stage = 'click' and at >= p_from and at < p_to),
    'cinevora_signups', (select count(*) from public.waitlist where role = 'cinevora' and created_at >= p_from and created_at < p_to),
    'collaborations', (select count(*) from public.collaborations where created_at >= p_from and created_at < p_to),
    'founding_artists', (select count(distinct owner) from public.tracks where live_at < timestamptz '2028-01-01 00:00:00+00'),
    'months', (select coalesce(jsonb_agg(m order by m->>'month'), '[]'::jsonb) from (
        select jsonb_build_object(
          'month', to_char(d, 'YYYY-MM'),
          'registrations', (select count(*) from public.profiles where created_at >= d and created_at < d + interval '1 month'),
          'published', (select count(*) from public.tracks where live_at >= d and live_at < d + interval '1 month'),
          'downloads', (select count(*) from public.pulse_events where type = 'download' and at >= d and at < d + interval '1 month')) as m
        from generate_series(date_trunc('month', p_from), date_trunc('month', p_to - interval '1 second'), interval '1 month') d) s)
  ) into r;
  return r;
end $$;
revoke execute on function public.founder_stats(timestamptz, timestamptz) from public, anon;
grant execute on function public.founder_stats(timestamptz, timestamptz) to authenticated;
