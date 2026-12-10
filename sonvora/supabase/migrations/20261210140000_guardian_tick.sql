-- 16 and 17 year olds can upload once they confirm, with one tick, that a parent or guardian agrees.
-- Until now uploading waited for a guardian process that did not exist yet, which blocked them entirely.
-- The confirmation is self-declared, like the age answer, and recorded with the server's time and how it
-- was given (guardian_method = 'self-declared'), so a later, stronger process can tell them apart.
-- A lawyer should decide whether this is enough (terms.html, open questions).

alter table public.profiles add column if not exists guardian_method text;
revoke update (guardian_authorized_at, guardian_method) on public.profiles from authenticated;

create or replace function public.confirm_guardian() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare t timestamptz := now();
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  update public.profiles set guardian_authorized_at = t, guardian_method = 'self-declared'
   where id = auth.uid() and age_band = '16-17' and guardian_authorized_at is null;
  if not found then raise exception 'Nothing to confirm' using errcode = '23514'; end if;
  return t;
end $$;

revoke execute on function public.confirm_guardian() from public, anon;
grant execute on function public.confirm_guardian() to authenticated;
