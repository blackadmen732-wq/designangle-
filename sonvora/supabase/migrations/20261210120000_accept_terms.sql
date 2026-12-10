-- An artist's agreement to the Terms, the Artist Agreement and the privacy notice, recorded once,
-- with the version of the documents they saw and the server's time (never the browser's).
-- Until now the sign-in page only asked people to read the documents; nothing was recorded.
-- Uploading waits for this record (the studio asks first); existing artists are asked the next time.

alter table public.profiles add column if not exists terms_accepted_at timestamptz;
alter table public.profiles add column if not exists terms_version text;
revoke update (terms_accepted_at, terms_version) on public.profiles from authenticated;

create or replace function public.accept_terms(p_version text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare t timestamptz := now();
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if coalesce(p_version, '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z0-9-]*$' then
    raise exception 'Unknown version' using errcode = '23514';
  end if;
  update public.profiles set terms_accepted_at = t, terms_version = p_version where id = auth.uid();
  return t;
end $$;

revoke execute on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;
