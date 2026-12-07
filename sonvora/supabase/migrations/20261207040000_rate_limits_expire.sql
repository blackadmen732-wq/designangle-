-- Rate-limit rows hold a keyed hash of a connection address or email. The longest limit window
-- is 60 minutes, so nothing older than 24 hours is needed: every insert clears the old rows,
-- which keeps the privacy notice's "deleted within 24 hours" true.
create index if not exists rate_limits_at on public.rate_limits (at);
create or replace function public.rate_limits_expire() returns trigger language plpgsql
security definer set search_path = '' as $$
begin delete from public.rate_limits where at < now() - interval '24 hours'; return null; end $$;
revoke all on function public.rate_limits_expire() from public, anon, authenticated;
drop trigger if exists rate_limits_expire on public.rate_limits;
create trigger rate_limits_expire after insert on public.rate_limits
  for each statement execute function public.rate_limits_expire();
delete from public.rate_limits where at < now() - interval '24 hours';
