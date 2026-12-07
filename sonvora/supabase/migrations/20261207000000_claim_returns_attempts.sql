drop function public.claim_screening_job();
create function public.claim_screening_job() returns table (job_id bigint, track_id text, file_path text, file_sha256 text, attempts int)
language sql security definer set search_path = '' as $$
  update public.screening_jobs j set status = 'running', started_at = now(), attempts = j.attempts + 1
  where j.id = (select id from public.screening_jobs where status = 'queued' order by created_at for update skip locked limit 1)
  returning j.id, j.track_id,
    (select t.file_path from public.tracks t where t.id = j.track_id),
    (select t.file_sha256 from public.tracks t where t.id = j.track_id),
    j.attempts;
$$;
revoke execute on function public.claim_screening_job() from public, anon, authenticated;
grant execute on function public.claim_screening_job() to service_role;
