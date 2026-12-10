-- An artist chooses their own username: the @name on their studio and the address of their public page
-- (artist.html?a=<username>). Until now the address was made once from the artist name when the first song
-- went live, and nobody could change it (20261207030000 revokes update on slug).
--
-- The column stays closed to direct updates; this one function is the only way to change it, so the same
-- rules always apply: lowercase letters, numbers and single hyphens, 2 to 30 long, not taken, not reserved.
-- The old address stops working when it changes; the studio says so next to the field.

create or replace function public.set_my_username(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare u text := lower(trim(both from coalesce(p_username, '')));
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  u := regexp_replace(u, '^@', '');
  if u !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(u) not between 2 and 30 then
    raise exception 'Use 2 to 30 lowercase letters, numbers or single hyphens' using errcode = '23514';
  end if;
  if u in ('sonvora', 'cinevora', 'admin', 'studio', 'support', 'help', 'official', 'staff', 'review', 'founder') then
    raise exception 'That username is reserved' using errcode = '23505';
  end if;
  if exists (select 1 from public.profiles where slug = u and id <> auth.uid()) then
    raise exception 'That username is taken' using errcode = '23505';
  end if;
  update public.profiles set slug = u where id = auth.uid();
  return u;
end $$;

revoke execute on function public.set_my_username(text) from public, anon;
grant execute on function public.set_my_username(text) to authenticated;
