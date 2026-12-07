-- Scheduled cleanup that runs whether or not anyone visits (pg_cron, included on every plan).
-- 1. rate_limits: rows older than 24 hours go, as the privacy notice says.
-- 2. visit and click-out events: since 7 Dec 2026 they store no visitor identifier at all; this
--    step stays as a guard, removing any identifier or dedupe key older than 48 hours;
--    the count stays, with nothing left that links it to a browser.
create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.sonvora_cleanup() returns void language plpgsql
security definer set search_path = '' as $$
begin
  delete from public.rate_limits where at < now() - interval '24 hours';
  update public.pulse_events
     set payload = payload - 'visitor', dedupe_key = null
   where type in ('visit', 'referral')
     and at < now() - interval '48 hours'
     and (payload ? 'visitor' or dedupe_key is not null);
end $$;
revoke all on function public.sonvora_cleanup() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'sonvora-cleanup';
select cron.schedule('sonvora-cleanup', '17 * * * *', 'select public.sonvora_cleanup()');
