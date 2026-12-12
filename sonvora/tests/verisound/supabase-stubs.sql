-- The parts of Supabase the VERISOUND migration uses, for a plain local Postgres (no Docker):
-- roles, auth.users, auth.uid() from request.jwt.claims, pg_cron's schedule calls, founders.
-- Used only by run-local.sh. Never run against a real project.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
create schema extensions; create schema auth;
grant usage on schema extensions, auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub', '')::uuid $$;
create schema cron;
create table cron.job (jobid bigserial primary key, jobname text, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as
  $$ insert into cron.job (jobname, schedule, command) values (n, s, c) returning jobid $$;
create function cron.unschedule(id bigint) returns boolean language sql as $$ delete from cron.job where jobid = id returning true $$;
create table public.founders (user_id uuid primary key);
create function public.is_founder() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.founders where user_id = auth.uid()) $$;
grant execute on function public.is_founder() to authenticated;
