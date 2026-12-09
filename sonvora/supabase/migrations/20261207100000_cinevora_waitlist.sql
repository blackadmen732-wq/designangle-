-- Applied to production 2026-12-09. CINEVORA early access, asked for on a song's page below its download.
-- Only an email, with explicit consent, and the song the person came from (so a referral can be
-- counted). No account, and nothing here is needed to play or download music.
alter table public.waitlist drop constraint waitlist_role_check;
alter table public.waitlist add constraint waitlist_role_check check (role in ('artist', 'creator', 'cinevora'));
-- artists still have to give a name and confirm their rights; the other roles do not
alter table public.waitlist drop constraint waitlist_check;
alter table public.waitlist add constraint waitlist_check check (role <> 'artist' or (artist_name is not null and rights_confirmed));
-- the song page the sign-up came from: a referral, not a link to the person
alter table public.waitlist add column source_track text references public.tracks(id) on delete set null;

-- which moment brought them (after a download, after a chosen part, the page itself) and the part's times,
-- so CINEVORA can open with that song and that part when it launches
alter table public.waitlist add column source_place text check (source_place in ('download', 'highlight', 'page', 'menu'));
alter table public.waitlist add column source_start integer check (source_start >= 0);
alter table public.waitlist add column source_end integer check (source_end > source_start);

-- CINEVORA's own funnel: moments seen and clicks. Deliberately its own table: it is not an artist's PULSE
-- event, it is never shown to artists as their numbers, and nothing that ranks songs reads it.
-- No visitor identifier is stored. Only the listen function (service role) writes here.
create table public.cinevora_funnel (
  id bigint generated always as identity primary key,
  stage text not null check (stage in ('seen', 'click')),
  place text not null check (place in ('download', 'highlight', 'page', 'menu')),
  track_id text references public.tracks(id) on delete set null,
  at timestamptz not null default now()
);
create index cinevora_funnel_at on public.cinevora_funnel (at);
alter table public.cinevora_funnel enable row level security;
revoke all on public.cinevora_funnel from anon, authenticated;

-- the owner's view (console / service role only): per day and place, seen → click → early-access sign-up.
-- Project activations are added once CINEVORA reports them; until then they are not shown, never estimated.
create or replace view public.cinevora_funnel_daily with (security_invoker = true) as
  with f as (
    select date_trunc('day', at)::date as day, place,
           count(*) filter (where stage = 'seen') as seen, count(*) filter (where stage = 'click') as clicks
    from public.cinevora_funnel group by 1, 2
  ), w as (
    select date_trunc('day', created_at)::date as day, coalesce(source_place, 'page') as place, count(*) as signups
    from public.waitlist where role = 'cinevora' group by 1, 2
  )
  select coalesce(f.day, w.day) as day, coalesce(f.place, w.place) as place,
         coalesce(f.seen, 0) as seen, coalesce(f.clicks, 0) as clicks, coalesce(w.signups, 0) as signups
  from f full join w on f.day = w.day and f.place = w.place;
revoke all on public.cinevora_funnel_daily from anon, authenticated;
