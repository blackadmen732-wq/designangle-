-- Staff invites: give the reviewer and founder roles to an address before its account exists.
-- The role is granted when that address is verified (a Google sign-in, or the emailed link opened),
-- never on sign-up alone, and the invite is then used up. Addresses are added by the owner in the
-- database, never in this file:
--   insert into public.staff_invites (email, reviewer, founder) values ('<address>', true, true);

create table public.staff_invites (
  email text primary key check (email = lower(email) and length(email) <= 200),
  reviewer boolean not null default false,
  founder boolean not null default false,
  added_at timestamptz not null default now()
);
alter table public.staff_invites enable row level security;
revoke all on public.staff_invites from anon, authenticated;

create or replace function public.claim_staff_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i public.staff_invites;
begin
  if new.email_confirmed_at is null or new.email is null then return new; end if;
  delete from public.staff_invites where email = lower(new.email) returning * into i;
  if i.email is null then return new; end if;
  if i.reviewer then insert into public.reviewers (user_id) values (new.id) on conflict do nothing; end if;
  if i.founder then insert into public.founders (user_id) values (new.id) on conflict do nothing; end if;
  return new;
end $$;
revoke execute on function public.claim_staff_invite() from public, anon, authenticated;

drop trigger if exists claim_staff_invite on auth.users;
create trigger claim_staff_invite after insert or update of email_confirmed_at on auth.users
  for each row execute function public.claim_staff_invite();
