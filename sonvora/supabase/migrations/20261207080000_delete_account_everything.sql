-- Deleting an account removes everything SONVORA holds under that person's email, not only the
-- account: their early-access entry too, and any sign-in audit rows the database keeps about them.
-- Files must still be deleted first (the studio does that), because storage objects can't be
-- removed from SQL.
create or replace function public.delete_my_account() returns void language plpgsql
security definer set search_path = '' as $$
declare me uuid := auth.uid(); my_email text;
begin
  if me is null then raise exception 'sign in first' using errcode = 'insufficient_privilege'; end if;
  if exists (select 1 from storage.objects where bucket_id in ('recordings', 'avatars', 'covers') and (storage.foldername(name))[1] = me::text) then
    raise exception 'delete your files first' using errcode = 'check_violation';
  end if;
  select email into my_email from auth.users where id = me;
  if my_email is not null then delete from public.waitlist where lower(email) = lower(my_email); end if;
  delete from auth.audit_log_entries where payload->>'actor_id' = me::text;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
