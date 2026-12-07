-- DRAFT, NOT APPLIED. CINEVORA early access, asked for on a song's page below its download.
-- Only an email, with explicit consent, and the song the person came from (so a referral can be
-- counted). No account, and nothing here is needed to play or download music.
alter table public.waitlist drop constraint waitlist_role_check;
alter table public.waitlist add constraint waitlist_role_check check (role in ('artist', 'creator', 'cinevora'));
-- artists still have to give a name and confirm their rights; the other roles do not
alter table public.waitlist drop constraint waitlist_check;
alter table public.waitlist add constraint waitlist_check check (role <> 'artist' or (artist_name is not null and rights_confirmed));
-- the song page the sign-up came from: a referral, not a link to the person
alter table public.waitlist add column source_track text references public.tracks(id) on delete set null;
