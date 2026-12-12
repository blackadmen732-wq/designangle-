-- VERISOUND developer platform: organizations, teams, API keys, prices, a prepaid credit ledger,
-- Stripe payments (test mode), usage records and the founders' admin views.
--
-- What this file promises, and where each promise is enforced:
--   * Money is counted in micro-dollars (1 USD = 1,000,000) as whole numbers. No floats touch a balance.
--   * A balance can never go below zero: CHECK constraints on vs_balances, and every change goes through
--     one function that locks the balance row first (select ... for update).
--   * Every change to a balance writes one ledger row in the same transaction. Ledger rows are never
--     updated or deleted (trigger), so the balance can always be rebuilt from the ledger.
--   * Credits are reserved before an analysis runs and either captured (charged) or released (returned).
--     A request settles once; settling again changes nothing.
--   * A Stripe payment credits an account once: unique Checkout session id, unique webhook event id.
--   * Test and live money never mix: balances, ledger rows, payments and keys each carry a mode.
--   * Commercial use is off: vs_settings.public_api_enabled, live_payments_enabled and auto_topup_enabled
--     are false. They change only by SQL run by the owner, never from the website.
--   * Browsers never write these tables directly. Signed-in people call the vs_* functions, which check
--     their role in the organization. The gateway and the billing function use the service role.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------------------------------
-- Settings: one row. Prices are proposed, not final; the site labels them so.
create table public.vs_settings (
  id boolean primary key default true check (id),
  public_api_enabled boolean not null default false,     -- live keys may run real analyses
  live_payments_enabled boolean not null default false,  -- Stripe live keys may take real money
  auto_topup_enabled boolean not null default false,     -- automatic replenishment may run at all
  engine_approved boolean not null default false,        -- CORE trained, independently evaluated, approved
  min_deposit_cents integer not null default 500 check (min_deposit_cents >= 50),
  max_deposit_cents integer not null default 1000000 check (max_deposit_cents >= min_deposit_cents),
  max_audio_seconds integer not null default 600 check (max_audio_seconds between 10 and 7200),
  max_audio_bytes bigint not null default 104857600 check (max_audio_bytes > 0),
  trial_analyses integer not null default 10 check (trial_analyses between 0 and 1000),
  default_rate_per_minute integer not null default 60 check (default_rate_per_minute between 1 and 6000),
  max_keys_per_org integer not null default 25 check (max_keys_per_org between 1 and 1000),
  max_orgs_per_user integer not null default 5 check (max_orgs_per_user between 1 and 100),
  pricing_status text not null default 'proposed' check (pricing_status in ('proposed', 'final')),
  updated_at timestamptz not null default now()
);
insert into public.vs_settings default values;

-- Prices per endpoint. charge = base_micros, plus per_minute_micros for every started minute past
-- included_seconds. The reservation for a request is the charge at vs_settings.max_audio_seconds.
create table public.vs_prices (
  endpoint text primary key check (endpoint ~ '^[a-z][a-z0-9_.]{1,40}$'),
  label text not null check (length(label) between 1 and 80),
  base_micros bigint not null check (base_micros >= 0),
  included_seconds integer not null default 300 check (included_seconds >= 0),
  per_minute_micros bigint not null default 0 check (per_minute_micros >= 0),
  est_cost_micros bigint not null default 0 check (est_cost_micros >= 0), -- the founders' estimate of compute per request
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
-- Illustrative: $0.05 per standard analysis up to five minutes, $0.01 per extra minute.
insert into public.vs_prices (endpoint, label, base_micros, included_seconds, per_minute_micros) values
  ('analysis.standard', 'Standard audio analysis', 50000, 300, 10000);

create or replace function public.vs_price(p_endpoint text, p_seconds numeric) returns bigint
language sql stable set search_path = '' as $$
  select p.base_micros + case when p_seconds is null or p_seconds <= p.included_seconds then 0
    else ceil((p_seconds - p.included_seconds) / 60.0)::bigint * p.per_minute_micros end
  from public.vs_prices p where p.endpoint = p_endpoint and p.active;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Organizations and their people
create table public.vs_orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  created_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'suspended')),
  monthly_limit_micros bigint check (monthly_limit_micros is null or monthly_limit_micros >= 0),
  retention_days integer not null default 7 check (retention_days between 0 and 90),
  auto_topup boolean not null default false,
  auto_topup_below_micros bigint not null default 0 check (auto_topup_below_micros >= 0),
  auto_topup_amount_cents integer not null default 0 check (auto_topup_amount_cents >= 0),
  auto_topup_monthly_cap_cents integer not null default 0 check (auto_topup_monthly_cap_cents >= 0),
  stripe_customer_test text,
  stripe_customer_live text,
  created_at timestamptz not null default now()
);

create table public.vs_members (
  org_id uuid not null references public.vs_orgs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'developer', 'billing', 'viewer')),
  added_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index vs_members_user on public.vs_members (user_id);

create table public.vs_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.vs_orgs(id) on delete cascade,
  email text not null check (email = lower(email) and length(email) <= 200),
  role text not null check (role in ('admin', 'developer', 'billing', 'viewer')),
  token_sha256 text not null unique,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz
);

-- Is the signed-in person a member with one of these roles?
create or replace function public.vs_role_in(p_org uuid, p_roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vs_members m join public.vs_orgs o on o.id = m.org_id
    where m.org_id = p_org and m.user_id = auth.uid() and m.role = any (p_roles));
$$;
create or replace function public.vs_member_of(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vs_members where org_id = p_org and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------------------------------
-- Balances and the ledger
create table public.vs_balances (
  org_id uuid not null references public.vs_orgs(id) on delete cascade,
  mode text not null check (mode in ('test', 'live')),
  available_micros bigint not null default 0 check (available_micros >= 0),
  reserved_micros bigint not null default 0 check (reserved_micros >= 0),
  updated_at timestamptz not null default now(),
  primary key (org_id, mode)
);

create table public.vs_ledger (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.vs_orgs(id) on delete cascade,
  mode text not null check (mode in ('test', 'live')),
  kind text not null check (kind in ('purchase', 'trial', 'reserve', 'capture', 'release', 'refund', 'adjustment', 'auto_topup')),
  delta_available bigint not null,
  delta_reserved bigint not null,
  available_after bigint not null,
  reserved_after bigint not null,
  request_id uuid,
  payment_id uuid,
  actor uuid,
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now()
);
create index vs_ledger_org on public.vs_ledger (org_id, mode, created_at desc);

create or replace function public.vs_ledger_append_only() returns trigger
language plpgsql set search_path = '' as $$
begin raise exception 'the credit ledger is append-only' using errcode = 'insufficient_privilege'; end $$;
create trigger vs_ledger_no_update before update or delete on public.vs_ledger
  for each row execute function public.vs_ledger_append_only();

-- The one place a balance changes. Locks the row, applies both deltas, writes the ledger row.
-- Fails (rolling back the caller's transaction) if either side would go below zero.
create or replace function public.vs_move(
  p_org uuid, p_mode text, p_kind text, p_avail bigint, p_reserved bigint,
  p_request uuid default null, p_payment uuid default null, p_actor uuid default null, p_note text default null
) returns public.vs_balances
language plpgsql security definer set search_path = '' as $$
declare b public.vs_balances;
begin
  insert into public.vs_balances (org_id, mode) values (p_org, p_mode) on conflict do nothing;
  select * into b from public.vs_balances where org_id = p_org and mode = p_mode for update;
  if b.available_micros + p_avail < 0 or b.reserved_micros + p_reserved < 0 then
    raise exception 'insufficient balance' using errcode = 'check_violation';
  end if;
  update public.vs_balances set available_micros = available_micros + p_avail,
    reserved_micros = reserved_micros + p_reserved, updated_at = now()
    where org_id = p_org and mode = p_mode returning * into b;
  insert into public.vs_ledger (org_id, mode, kind, delta_available, delta_reserved, available_after, reserved_after,
    request_id, payment_id, actor, note)
  values (p_org, p_mode, p_kind, p_avail, p_reserved, b.available_micros, b.reserved_micros,
    p_request, p_payment, p_actor, p_note);
  return b;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- API keys. The full key is shown once; only its SHA-256 is stored.
create table public.vs_api_keys (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.vs_orgs(id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  mode text not null check (mode in ('test', 'live')),
  prefix text not null,                         -- e.g. vs_test_3fA9 (shown in lists)
  key_sha256 text not null unique,
  scopes text[] not null default array['analyses:write', 'analyses:read']
    check (scopes <@ array['analyses:write', 'analyses:read', 'analyses:delete', 'usage:read']::text[] and cardinality(scopes) > 0),
  monthly_limit_micros bigint check (monthly_limit_micros is null or monthly_limit_micros >= 0),
  rate_per_minute integer not null check (rate_per_minute between 1 and 6000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,                       -- set when rotated: the old key keeps working until then
  revoked_at timestamptz,
  replaced_by uuid references public.vs_api_keys(id) on delete set null
);
create index vs_api_keys_org on public.vs_api_keys (org_id);

create table public.vs_rate (
  key_id uuid not null references public.vs_api_keys(id) on delete cascade,
  minute timestamptz not null,
  hits integer not null default 0,
  primary key (key_id, minute)
);

-- ---------------------------------------------------------------------------------------------------
-- Requests: every call to the analysis endpoint, its reservation, charge and result.
create table public.vs_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.vs_orgs(id) on delete cascade,
  key_id uuid references public.vs_api_keys(id) on delete set null,
  mode text not null check (mode in ('test', 'live')),
  endpoint text not null,
  idempotency_key text check (idempotency_key is null or length(idempotency_key) between 1 and 100),
  status text not null check (status in ('reserved', 'queued', 'running', 'succeeded', 'failed')),
  http_status integer,
  audio_sha256 text check (audio_sha256 is null or audio_sha256 ~ '^[0-9a-f]{64}$'),
  audio_bytes bigint,
  audio_seconds numeric,
  reserved_micros bigint not null default 0 check (reserved_micros >= 0),
  charged_micros bigint not null default 0 check (charged_micros >= 0),
  engine_job_id text,
  result jsonb,
  result_deleted_at timestamptz,
  error text check (error is null or length(error) <= 500),
  ip_hash text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (org_id, idempotency_key)
);
create index vs_requests_org on public.vs_requests (org_id, created_at desc);
create index vs_requests_key_month on public.vs_requests (key_id, created_at);
create index vs_requests_open on public.vs_requests (status) where status in ('reserved', 'queued', 'running');

-- ---------------------------------------------------------------------------------------------------
-- Payments (Stripe Checkout). One row per checkout; credited once.
create table public.vs_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.vs_orgs(id) on delete cascade,
  mode text not null check (mode in ('test', 'live')),
  kind text not null default 'checkout' check (kind in ('checkout', 'auto_topup')),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'usd' check (currency = 'usd'),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired', 'refunded', 'partially_refunded')),
  stripe_session_id text unique,
  stripe_payment_intent text unique,
  receipt_url text,
  invoice_url text,
  refunded_cents integer not null default 0 check (refunded_cents >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  credited_at timestamptz
);
create index vs_payments_org on public.vs_payments (org_id, created_at desc);

create table public.vs_stripe_events (
  event_id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

-- Infrastructure costs the founders record, for the profit view (RunPod, Supabase, Vercel, Stripe fees).
create table public.vs_costs (
  id bigint generated always as identity primary key,
  day date not null,
  provider text not null check (length(provider) between 1 and 40),
  amount_micros bigint not null check (amount_micros >= 0),
  note text check (note is null or length(note) <= 200),
  added_by uuid references auth.users(id) on delete set null,
  added_at timestamptz not null default now()
);

-- Early-access requests from the public page.
create table public.vs_early_access (
  id bigint generated always as identity primary key,
  email text not null check (email = lower(email) and length(email) <= 200),
  company text check (company is null or length(company) <= 120),
  kind text check (kind in ('developer', 'platform', 'label', 'distributor', 'research', 'other')),
  use_case text check (use_case is null or length(use_case) <= 1000),
  consent_at timestamptz not null,
  created_at timestamptz not null default now()
);
create unique index vs_early_access_email on public.vs_early_access (email);

-- Admin actions, kept.
create table public.vs_audit (
  id bigint generated always as identity primary key,
  actor uuid,
  org_id uuid,
  action text not null,
  detail jsonb,
  at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------
-- Row-level security: members read their organization; nobody writes directly.
alter table public.vs_settings enable row level security;
alter table public.vs_prices enable row level security;
alter table public.vs_orgs enable row level security;
alter table public.vs_members enable row level security;
alter table public.vs_invites enable row level security;
alter table public.vs_balances enable row level security;
alter table public.vs_ledger enable row level security;
alter table public.vs_api_keys enable row level security;
alter table public.vs_rate enable row level security;
alter table public.vs_requests enable row level security;
alter table public.vs_payments enable row level security;
alter table public.vs_stripe_events enable row level security;
alter table public.vs_costs enable row level security;
alter table public.vs_early_access enable row level security;
alter table public.vs_audit enable row level security;

revoke all on public.vs_settings, public.vs_prices, public.vs_orgs, public.vs_members, public.vs_invites,
  public.vs_balances, public.vs_ledger, public.vs_api_keys, public.vs_rate, public.vs_requests, public.vs_payments,
  public.vs_stripe_events, public.vs_costs, public.vs_early_access, public.vs_audit from anon, authenticated;

grant select on public.vs_settings, public.vs_prices to anon, authenticated;
create policy vs_settings_read on public.vs_settings for select using (true);
create policy vs_prices_read on public.vs_prices for select using (active or public.is_founder());

grant select on public.vs_orgs, public.vs_members, public.vs_balances, public.vs_ledger, public.vs_payments to authenticated;
create policy vs_orgs_read on public.vs_orgs for select to authenticated using (public.vs_member_of(id) or public.is_founder());
create policy vs_members_read on public.vs_members for select to authenticated using (public.vs_member_of(org_id) or public.is_founder());
create policy vs_balances_read on public.vs_balances for select to authenticated using (public.vs_member_of(org_id) or public.is_founder());
create policy vs_ledger_read on public.vs_ledger for select to authenticated using (public.vs_member_of(org_id) or public.is_founder());
create policy vs_payments_read on public.vs_payments for select to authenticated using (public.vs_member_of(org_id) or public.is_founder());

-- Keys: every column but the hash.
grant select (id, org_id, name, mode, prefix, scopes, monthly_limit_micros, rate_per_minute, created_by, created_at,
  last_used_at, expires_at, revoked_at, replaced_by) on public.vs_api_keys to authenticated;
create policy vs_keys_read on public.vs_api_keys for select to authenticated using (public.vs_member_of(org_id) or public.is_founder());

-- Requests: everything but the hashed address. Results are readable only by members (not founders:
-- the admin views show counts and money, never a customer's results).
grant select (id, org_id, key_id, mode, endpoint, idempotency_key, status, http_status, audio_sha256, audio_bytes,
  audio_seconds, reserved_micros, charged_micros, result, result_deleted_at, error, created_at, finished_at)
  on public.vs_requests to authenticated;
create policy vs_requests_read on public.vs_requests for select to authenticated using (public.vs_member_of(org_id));

grant select (id, org_id, email, role, created_at, expires_at, accepted_at) on public.vs_invites to authenticated;
create policy vs_invites_read on public.vs_invites for select to authenticated using (public.vs_role_in(org_id, array['owner', 'admin']));

grant select on public.vs_costs, public.vs_early_access, public.vs_audit to authenticated;
create policy vs_costs_read on public.vs_costs for select to authenticated using (public.is_founder());
create policy vs_early_read on public.vs_early_access for select to authenticated using (public.is_founder());
create policy vs_audit_read on public.vs_audit for select to authenticated using (public.is_founder());

-- ---------------------------------------------------------------------------------------------------
-- Console functions (signed-in people). Each checks the caller's role.

create or replace function public.vs_create_org(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; s public.vs_settings; v_trial bigint; v_first boolean; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'sign in first' using errcode = 'insufficient_privilege'; end if;
  select * into s from public.vs_settings;
  if (select count(*) from public.vs_orgs where created_by = v_uid) >= s.max_orgs_per_user then
    raise exception 'organization limit reached' using errcode = 'check_violation';
  end if;
  v_first := not exists (select 1 from public.vs_orgs where created_by = v_uid);
  insert into public.vs_orgs (name, created_by) values (left(trim(p_name), 80), v_uid) returning id into v_org;
  insert into public.vs_members (org_id, user_id, role) values (v_org, v_uid, 'owner');
  insert into public.vs_balances (org_id, mode) values (v_org, 'test'), (v_org, 'live');
  -- trial analyses, once per person (their first organization), in both modes
  v_trial := coalesce(public.vs_price('analysis.standard', 0), 0) * s.trial_analyses;
  if v_first and v_trial > 0 then
    perform public.vs_move(v_org, 'test', 'trial', v_trial, 0, null, null, v_uid, 'trial analyses');
    perform public.vs_move(v_org, 'live', 'trial', v_trial, 0, null, null, v_uid, 'trial analyses');
  end if;
  return v_org;
end $$;

create or replace function public.vs_my_orgs() returns table (id uuid, name text, role text, status text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, m.role, o.status, o.created_at from public.vs_orgs o
  join public.vs_members m on m.org_id = o.id where m.user_id = auth.uid() order by o.created_at;
$$;

create or replace function public.vs_rename_org(p_org uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.vs_role_in(p_org, array['owner', 'admin']) then raise exception 'owners and admins only' using errcode = 'insufficient_privilege'; end if;
  update public.vs_orgs set name = left(trim(p_name), 80) where id = p_org;
end $$;

-- Spending limits, retention and automatic replenishment (which stays off while vs_settings says so).
create or replace function public.vs_update_org_settings(
  p_org uuid, p_monthly_limit_micros bigint, p_retention_days integer,
  p_auto_topup boolean, p_auto_below_micros bigint, p_auto_amount_cents integer, p_auto_cap_cents integer
) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.vs_settings;
begin
  if not public.vs_role_in(p_org, array['owner', 'admin']) then raise exception 'owners and admins only' using errcode = 'insufficient_privilege'; end if;
  select * into s from public.vs_settings;
  if p_auto_topup and not s.auto_topup_enabled then
    raise exception 'automatic replenishment is not available yet' using errcode = 'feature_not_supported';
  end if;
  if p_auto_topup and (coalesce(p_auto_amount_cents, 0) < s.min_deposit_cents or coalesce(p_auto_cap_cents, 0) < p_auto_amount_cents) then
    raise exception 'set an amount of at least the minimum deposit and a monthly cap at least that large' using errcode = 'check_violation';
  end if;
  update public.vs_orgs set monthly_limit_micros = p_monthly_limit_micros, retention_days = p_retention_days,
    auto_topup = coalesce(p_auto_topup, false), auto_topup_below_micros = coalesce(p_auto_below_micros, 0),
    auto_topup_amount_cents = coalesce(p_auto_amount_cents, 0), auto_topup_monthly_cap_cents = coalesce(p_auto_cap_cents, 0)
    where id = p_org;
end $$;

-- Keys
create or replace function public.vs_new_secret(p_mode text) returns text
language sql volatile set search_path = '' as $$
  select 'vs_' || p_mode || '_' || translate(encode(extensions.gen_random_bytes(30), 'base64'), '+/=', 'xyz');
$$;

create or replace function public.vs_create_key(
  p_org uuid, p_name text, p_mode text, p_scopes text[], p_monthly_limit_micros bigint default null, p_rate_per_minute integer default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.vs_settings; v_secret text; v_id uuid;
begin
  if not public.vs_role_in(p_org, array['owner', 'admin', 'developer']) then raise exception 'owners, admins and developers only' using errcode = 'insufficient_privilege'; end if;
  if (select status from public.vs_orgs where id = p_org) <> 'active' then raise exception 'organization suspended' using errcode = 'insufficient_privilege'; end if;
  select * into s from public.vs_settings;
  if p_mode not in ('test', 'live') then raise exception 'mode must be test or live' using errcode = 'check_violation'; end if;
  if (select count(*) from public.vs_api_keys where org_id = p_org and revoked_at is null) >= s.max_keys_per_org then
    raise exception 'key limit reached' using errcode = 'check_violation';
  end if;
  v_secret := public.vs_new_secret(p_mode);
  insert into public.vs_api_keys (org_id, name, mode, prefix, key_sha256, scopes, monthly_limit_micros, rate_per_minute, created_by)
  values (p_org, left(trim(p_name), 60), p_mode, left(v_secret, length('vs_' || p_mode || '_') + 4),
    encode(extensions.digest(v_secret, 'sha256'), 'hex'), coalesce(p_scopes, array['analyses:write', 'analyses:read']),
    p_monthly_limit_micros, least(coalesce(p_rate_per_minute, s.default_rate_per_minute), s.default_rate_per_minute * 10), auth.uid())
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'secret', v_secret);
end $$;

create or replace function public.vs_update_key(p_key uuid, p_name text, p_scopes text[], p_monthly_limit_micros bigint, p_rate_per_minute integer) returns void
language plpgsql security definer set search_path = '' as $$
declare k public.vs_api_keys; s public.vs_settings;
begin
  select * into k from public.vs_api_keys where id = p_key;
  if k.id is null or not public.vs_role_in(k.org_id, array['owner', 'admin', 'developer']) then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  select * into s from public.vs_settings;
  update public.vs_api_keys set name = left(trim(p_name), 60), scopes = p_scopes, monthly_limit_micros = p_monthly_limit_micros,
    rate_per_minute = least(greatest(coalesce(p_rate_per_minute, rate_per_minute), 1), s.default_rate_per_minute * 10)
    where id = p_key;
end $$;

create or replace function public.vs_revoke_key(p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare k public.vs_api_keys;
begin
  select * into k from public.vs_api_keys where id = p_key;
  if k.id is null or not public.vs_role_in(k.org_id, array['owner', 'admin', 'developer']) then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  update public.vs_api_keys set revoked_at = coalesce(revoked_at, now()) where id = p_key;
end $$;

-- A new key with the same settings; the old one keeps working for p_grace_minutes (0 to 10080), then stops.
create or replace function public.vs_rotate_key(p_key uuid, p_grace_minutes integer default 60) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k public.vs_api_keys; v_secret text; v_id uuid;
begin
  select * into k from public.vs_api_keys where id = p_key for update;
  if k.id is null or not public.vs_role_in(k.org_id, array['owner', 'admin', 'developer']) then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if k.revoked_at is not null or k.replaced_by is not null then raise exception 'this key is already revoked or rotated' using errcode = 'check_violation'; end if;
  v_secret := public.vs_new_secret(k.mode);
  insert into public.vs_api_keys (org_id, name, mode, prefix, key_sha256, scopes, monthly_limit_micros, rate_per_minute, created_by)
  values (k.org_id, k.name, k.mode, left(v_secret, length('vs_' || k.mode || '_') + 4), encode(extensions.digest(v_secret, 'sha256'), 'hex'),
    k.scopes, k.monthly_limit_micros, k.rate_per_minute, auth.uid()) returning id into v_id;
  update public.vs_api_keys set replaced_by = v_id,
    expires_at = now() + make_interval(mins => least(greatest(coalesce(p_grace_minutes, 60), 0), 10080)) where id = p_key;
  return jsonb_build_object('id', v_id, 'secret', v_secret);
end $$;

-- Usage for the console: per day, per key, with money. Members only.
create or replace function public.vs_usage(p_org uuid, p_mode text, p_days integer default 30)
returns table (day date, key_id uuid, requests bigint, succeeded bigint, failed bigint, charged_micros bigint, audio_seconds numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.vs_member_of(p_org) then raise exception 'members only' using errcode = 'insufficient_privilege'; end if;
  return query select (r.created_at at time zone 'utc')::date, r.key_id, count(*), count(*) filter (where r.status = 'succeeded'),
    count(*) filter (where r.status = 'failed'), coalesce(sum(r.charged_micros), 0)::bigint, coalesce(sum(r.audio_seconds), 0)
    from public.vs_requests r where r.org_id = p_org and r.mode = p_mode
      and r.created_at >= now() - make_interval(days => least(greatest(p_days, 1), 366))
    group by 1, 2 order by 1;
end $$;

-- Delete stored results (the customer's own retention control). Money records stay.
create or replace function public.vs_delete_result(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.vs_requests;
begin
  select * into r from public.vs_requests where id = p_request;
  if r.id is null or not public.vs_role_in(r.org_id, array['owner', 'admin', 'developer']) then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  update public.vs_requests set result = null, result_deleted_at = coalesce(result_deleted_at, now()) where id = p_request;
end $$;

create or replace function public.vs_delete_all_results(p_org uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.vs_role_in(p_org, array['owner', 'admin']) then raise exception 'owners and admins only' using errcode = 'insufficient_privilege'; end if;
  update public.vs_requests set result = null, result_deleted_at = now() where org_id = p_org and result is not null;
  get diagnostics n = row_count;
  return n;
end $$;

-- Teams. Invites are links the inviter copies and sends; no email is sent by SONVORA.
create or replace function public.vs_invite(p_org uuid, p_email text, p_role text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if not public.vs_role_in(p_org, array['owner', 'admin']) then raise exception 'owners and admins only' using errcode = 'insufficient_privilege'; end if;
  if p_role not in ('admin', 'developer', 'billing', 'viewer') then raise exception 'unknown role' using errcode = 'check_violation'; end if;
  if lower(trim(p_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'enter an email address' using errcode = 'check_violation'; end if;
  if (select count(*) from public.vs_invites where org_id = p_org and accepted_at is null and expires_at > now()) >= 50 then
    raise exception 'too many open invites' using errcode = 'check_violation';
  end if;
  v_token := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', 'xyz');
  insert into public.vs_invites (org_id, email, role, token_sha256, invited_by)
  values (p_org, lower(trim(p_email)), p_role, encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());
  return v_token;
end $$;

-- Accepted only by a signed-in person whose verified address is the invited one.
create or replace function public.vs_accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.vs_invites; u auth.users;
begin
  select * into u from auth.users where id = auth.uid();
  if u.id is null then raise exception 'sign in first' using errcode = 'insufficient_privilege'; end if;
  select * into i from public.vs_invites where token_sha256 = encode(extensions.digest(p_token, 'sha256'), 'hex') for update;
  if i.id is null or i.accepted_at is not null or i.expires_at <= now() then raise exception 'this invite is used or expired' using errcode = 'check_violation'; end if;
  if u.email_confirmed_at is null or lower(u.email) <> i.email then raise exception 'this invite is for another address' using errcode = 'insufficient_privilege'; end if;
  insert into public.vs_members (org_id, user_id, role) values (i.org_id, u.id, i.role) on conflict (org_id, user_id) do nothing;
  update public.vs_invites set accepted_at = now() where id = i.id;
  return i.org_id;
end $$;

create or replace function public.vs_cancel_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select org_id into v_org from public.vs_invites where id = p_invite;
  if v_org is null or not public.vs_role_in(v_org, array['owner', 'admin']) then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  delete from public.vs_invites where id = p_invite and accepted_at is null;
end $$;

-- Team list with addresses (members only; addresses come from auth.users, never stored twice).
create or replace function public.vs_team(p_org uuid) returns table (user_id uuid, email text, role text, added_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.vs_member_of(p_org) then raise exception 'members only' using errcode = 'insufficient_privilege'; end if;
  return query select m.user_id, u.email::text, m.role, m.added_at from public.vs_members m join auth.users u on u.id = m.user_id
    where m.org_id = p_org order by m.added_at;
end $$;

create or replace function public.vs_set_role(p_org uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.vs_role_in(p_org, array['owner', 'admin']) then raise exception 'owners and admins only' using errcode = 'insufficient_privilege'; end if;
  if p_role not in ('owner', 'admin', 'developer', 'billing', 'viewer') then raise exception 'unknown role' using errcode = 'check_violation'; end if;
  if p_role = 'owner' and not public.vs_role_in(p_org, array['owner']) then raise exception 'only an owner can make an owner' using errcode = 'insufficient_privilege'; end if;
  if (select role from public.vs_members where org_id = p_org and user_id = p_user) = 'owner' and not public.vs_role_in(p_org, array['owner']) then
    raise exception 'only an owner can change an owner' using errcode = 'insufficient_privilege';
  end if;
  update public.vs_members set role = p_role where org_id = p_org and user_id = p_user;
  if not exists (select 1 from public.vs_members where org_id = p_org and role = 'owner') then
    raise exception 'an organization keeps at least one owner' using errcode = 'check_violation';
  end if;
end $$;

create or replace function public.vs_remove_member(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user <> auth.uid() and not public.vs_role_in(p_org, array['owner', 'admin']) then raise exception 'owners and admins only' using errcode = 'insufficient_privilege'; end if;
  if (select role from public.vs_members where org_id = p_org and user_id = p_user) = 'owner' and not public.vs_role_in(p_org, array['owner']) then
    raise exception 'only an owner can remove an owner' using errcode = 'insufficient_privilege';
  end if;
  delete from public.vs_members where org_id = p_org and user_id = p_user;
  if not exists (select 1 from public.vs_members where org_id = p_org and role = 'owner') then
    raise exception 'an organization keeps at least one owner' using errcode = 'check_violation';
  end if;
end $$;

-- Early access, through the gateway function (which rate-limits by address). Duplicate addresses are
-- accepted silently so the form reveals nothing.
create or replace function public.vs_request_access(p_email text, p_company text, p_kind text, p_use_case text, p_consent boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(p_email));
begin
  if not coalesce(p_consent, false) then raise exception 'consent needed' using errcode = 'check_violation'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' or length(e) > 200 then raise exception 'enter an email address' using errcode = 'check_violation'; end if;
  insert into public.vs_early_access (email, company, kind, use_case, consent_at)
  values (e, nullif(left(trim(p_company), 120), ''), case when p_kind in ('developer', 'platform', 'label', 'distributor', 'research', 'other') then p_kind end,
    nullif(left(trim(p_use_case), 1000), ''), now())
  on conflict (email) do nothing;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- Gateway functions (service role only). The edge function hashes the presented key; the plain key
-- never reaches the database.

-- Authenticate a key for a scope and count it against its per-minute limit.
create or replace function public.vs_gateway_auth(p_key_sha256 text, p_scope text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k public.vs_api_keys; o public.vs_orgs; v_hits integer;
begin
  select * into k from public.vs_api_keys where key_sha256 = p_key_sha256;
  if k.id is null or k.revoked_at is not null or (k.expires_at is not null and k.expires_at <= now()) then
    return jsonb_build_object('error', 'invalid_key', 'status', 401);
  end if;
  select * into o from public.vs_orgs where id = k.org_id;
  if o.status <> 'active' then return jsonb_build_object('error', 'organization_suspended', 'status', 403); end if;
  if not (p_scope = any (k.scopes)) then return jsonb_build_object('error', 'missing_scope', 'status', 403, 'scope', p_scope); end if;
  insert into public.vs_rate (key_id, minute, hits) values (k.id, date_trunc('minute', now()), 1)
    on conflict (key_id, minute) do update set hits = public.vs_rate.hits + 1 returning hits into v_hits;
  if v_hits > k.rate_per_minute then
    return jsonb_build_object('error', 'rate_limited', 'status', 429, 'retry_after', 60 - extract(second from now())::int);
  end if;
  update public.vs_api_keys set last_used_at = now() where id = k.id and (last_used_at is null or last_used_at < now() - interval '1 minute');
  return jsonb_build_object('key_id', k.id, 'org_id', k.org_id, 'mode', k.mode);
end $$;

-- Reserve credits for one analysis. Idempotent per organization and Idempotency-Key.
create or replace function public.vs_gateway_reserve(
  p_key_sha256 text, p_endpoint text, p_idempotency_key text, p_audio_sha256 text, p_audio_bytes bigint, p_ip_hash text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a jsonb; s public.vs_settings; k public.vs_api_keys; o public.vs_orgs; r public.vs_requests;
  v_amount bigint; v_month_key bigint; v_month_org bigint; v_id uuid;
begin
  a := public.vs_gateway_auth(p_key_sha256, 'analyses:write');
  if a ? 'error' then return a; end if;
  select * into s from public.vs_settings;
  select * into k from public.vs_api_keys where id = (a->>'key_id')::uuid;
  select * into o from public.vs_orgs where id = k.org_id;

  if p_idempotency_key is not null then
    select * into r from public.vs_requests where org_id = k.org_id and idempotency_key = p_idempotency_key;
    if r.id is not null then
      if r.audio_sha256 is distinct from p_audio_sha256 then
        return jsonb_build_object('error', 'idempotency_key_reused', 'status', 409);
      end if;
      return jsonb_build_object('request_id', r.id, 'org_id', r.org_id, 'replayed', true, 'status_text', r.status, 'mode', r.mode);
    end if;
  end if;

  if k.mode = 'live' and not (s.public_api_enabled and s.engine_approved) then
    return jsonb_build_object('error', 'live_access_disabled', 'status', 403);
  end if;
  if p_audio_bytes is null or p_audio_bytes <= 0 then return jsonb_build_object('error', 'empty_audio', 'status', 422); end if;
  if p_audio_bytes > s.max_audio_bytes then return jsonb_build_object('error', 'audio_too_large', 'status', 413); end if;

  v_amount := public.vs_price(p_endpoint, s.max_audio_seconds);
  if v_amount is null then return jsonb_build_object('error', 'unknown_endpoint', 'status', 404); end if;

  -- monthly limits count what is charged and what is held right now
  select coalesce(sum(charged_micros + case when status in ('reserved', 'queued', 'running') then reserved_micros else 0 end), 0)
    into v_month_key from public.vs_requests where key_id = k.id and created_at >= date_trunc('month', now());
  if k.monthly_limit_micros is not null and v_month_key + v_amount > k.monthly_limit_micros then
    return jsonb_build_object('error', 'key_spending_limit', 'status', 402);
  end if;
  select coalesce(sum(charged_micros + case when status in ('reserved', 'queued', 'running') then reserved_micros else 0 end), 0)
    into v_month_org from public.vs_requests where org_id = k.org_id and mode = k.mode and created_at >= date_trunc('month', now());
  if o.monthly_limit_micros is not null and v_month_org + v_amount > o.monthly_limit_micros then
    return jsonb_build_object('error', 'organization_spending_limit', 'status', 402);
  end if;

  begin
    insert into public.vs_requests (org_id, key_id, mode, endpoint, idempotency_key, status, audio_sha256, audio_bytes, reserved_micros, ip_hash)
    values (k.org_id, k.id, k.mode, p_endpoint, p_idempotency_key, 'reserved', p_audio_sha256, p_audio_bytes, v_amount, p_ip_hash)
    returning id into v_id;
  exception when unique_violation then
    -- the same Idempotency-Key arrived twice at once; the other call holds the reservation
    return jsonb_build_object('error', 'idempotency_conflict', 'status', 409);
  end;
  begin
    perform public.vs_move(k.org_id, k.mode, 'reserve', -v_amount, v_amount, v_id, null, null, null);
  exception when check_violation then
    delete from public.vs_requests where id = v_id;
    return jsonb_build_object('error', 'insufficient_credits', 'status', 402, 'needed_micros', v_amount);
  end;
  return jsonb_build_object('request_id', v_id, 'org_id', k.org_id, 'replayed', false, 'mode', k.mode, 'reserved_micros', v_amount);
end $$;

create or replace function public.vs_gateway_attach(p_request uuid, p_engine_job text) returns void
language sql security definer set search_path = '' as $$
  update public.vs_requests set engine_job_id = p_engine_job, status = 'queued' where id = p_request and status = 'reserved';
$$;

-- Settle a request once: capture the price of the measured duration and return the rest, or return all.
create or replace function public.vs_gateway_settle(p_request uuid, p_ok boolean, p_seconds numeric, p_result jsonb, p_error text, p_http integer default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.vs_requests; v_charge bigint;
begin
  select * into r from public.vs_requests where id = p_request for update;
  if r.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if r.status in ('succeeded', 'failed') then return jsonb_build_object('settled', false, 'status_text', r.status); end if;
  if p_ok then
    v_charge := least(coalesce(public.vs_price(r.endpoint, p_seconds), r.reserved_micros), r.reserved_micros);
    if v_charge > 0 then perform public.vs_move(r.org_id, r.mode, 'capture', 0, -v_charge, r.id, null, null, null); end if;
    if r.reserved_micros - v_charge > 0 then
      perform public.vs_move(r.org_id, r.mode, 'release', r.reserved_micros - v_charge, -(r.reserved_micros - v_charge), r.id, null, null, null);
    end if;
    update public.vs_requests set status = 'succeeded', charged_micros = v_charge, audio_seconds = p_seconds, result = p_result,
      http_status = coalesce(p_http, 200), finished_at = now(), error = null where id = r.id;
  else
    if r.reserved_micros > 0 then
      perform public.vs_move(r.org_id, r.mode, 'release', r.reserved_micros, -r.reserved_micros, r.id, null, null, 'analysis failed');
    end if;
    update public.vs_requests set status = 'failed', charged_micros = 0, http_status = p_http, finished_at = now(),
      error = left(p_error, 500) where id = r.id;
  end if;
  return jsonb_build_object('settled', true, 'charged_micros', coalesce(v_charge, 0));
end $$;

create or replace function public.vs_gateway_mark_running(p_request uuid) returns void
language sql security definer set search_path = '' as $$
  update public.vs_requests set status = 'running' where id = p_request and status = 'queued';
$$;

create or replace function public.vs_public_settings() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('public_api_enabled', public_api_enabled, 'live_payments_enabled', live_payments_enabled,
    'auto_topup_enabled', auto_topup_enabled, 'engine_approved', engine_approved, 'min_deposit_cents', min_deposit_cents,
    'max_deposit_cents', max_deposit_cents, 'max_audio_seconds', max_audio_seconds, 'max_audio_bytes', max_audio_bytes,
    'trial_analyses', trial_analyses, 'pricing_status', pricing_status) from public.vs_settings;
$$;

-- Reads for the gateway: one organization's requests only. Results never include the hashed address.
create or replace function public.vs_request_json(r public.vs_requests) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'object', 'analysis', 'mode', r.mode, 'endpoint', r.endpoint, 'status', r.status,
    'created_at', r.created_at, 'finished_at', r.finished_at, 'idempotency_key', r.idempotency_key,
    'audio', jsonb_build_object('sha256', r.audio_sha256, 'bytes', r.audio_bytes, 'seconds', r.audio_seconds),
    'cost', jsonb_build_object('reserved_usd', round(r.reserved_micros / 1000000.0, 6), 'charged_usd', round(r.charged_micros / 1000000.0, 6)),
    'result', r.result, 'result_deleted', r.result_deleted_at is not null, 'error', r.error,
    'engine_job_id', r.engine_job_id);
$$;

create or replace function public.vs_gateway_get(p_org uuid, p_request uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.vs_request_json(r) from public.vs_requests r where r.id = p_request and r.org_id = p_org;
$$;

create or replace function public.vs_gateway_list(p_org uuid, p_mode text, p_limit integer, p_before timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.vs_request_json(x) order by x.created_at desc), '[]'::jsonb) from (
    select * from public.vs_requests r where r.org_id = p_org and r.mode = p_mode and (p_before is null or r.created_at < p_before)
    order by r.created_at desc limit least(greatest(coalesce(p_limit, 20), 1), 100)) x;
$$;

create or replace function public.vs_gateway_forget(p_org uuid, p_request uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.vs_requests;
begin
  update public.vs_requests set result = null, result_deleted_at = coalesce(result_deleted_at, now())
    where id = p_request and org_id = p_org returning * into r;
  if r.id is null then return null; end if;
  return jsonb_build_object('id', r.id, 'engine_job_id', r.engine_job_id, 'mode', r.mode);
end $$;

create or replace function public.vs_gateway_balance(p_org uuid, p_mode text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('object', 'balance', 'mode', p_mode,
    'available_usd', round(coalesce(b.available_micros, 0) / 1000000.0, 6), 'reserved_usd', round(coalesce(b.reserved_micros, 0) / 1000000.0, 6))
  from (select 1) one left join public.vs_balances b on b.org_id = p_org and b.mode = p_mode;
$$;

create or replace function public.vs_gateway_usage(p_org uuid, p_mode text, p_days integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('object', 'usage', 'mode', p_mode, 'days', least(greatest(coalesce(p_days, 30), 1), 366),
    'requests', count(*), 'succeeded', count(*) filter (where status = 'succeeded'), 'failed', count(*) filter (where status = 'failed'),
    'charged_usd', round(coalesce(sum(charged_micros), 0) / 1000000.0, 6), 'audio_seconds', coalesce(sum(audio_seconds), 0))
  from public.vs_requests where org_id = p_org and mode = p_mode
    and created_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 366));
$$;

-- Requests still open after p_seconds: for the sweeper that settles live jobs and frees stuck holds.
create or replace function public.vs_gateway_open(p_seconds integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'org_id', org_id, 'mode', mode, 'status', status,
    'engine_job_id', engine_job_id, 'created_at', created_at) order by created_at), '[]'::jsonb)
  from (select * from public.vs_requests where status in ('reserved', 'queued', 'running')
    and created_at < now() - make_interval(secs => greatest(coalesce(p_seconds, 0), 0)) order by created_at limit 200) x;
$$;

-- A per-address counter for the public endpoints (early access). true = over the limit.
create table public.vs_ip_rate (
  bucket text not null,
  minute timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, minute)
);
alter table public.vs_ip_rate enable row level security;
revoke all on public.vs_ip_rate from anon, authenticated;
create or replace function public.vs_gateway_ip_limited(p_bucket text, p_per_hour integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  insert into public.vs_ip_rate (bucket, minute, hits) values (p_bucket, date_trunc('minute', now()), 1)
    on conflict (bucket, minute) do update set hits = public.vs_ip_rate.hits + 1;
  select coalesce(sum(hits), 0) into v from public.vs_ip_rate where bucket = p_bucket and minute > now() - interval '1 hour';
  return v > p_per_hour;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- Billing functions (service role only, called by the billing edge function).

create or replace function public.vs_begin_checkout(p_user uuid, p_org uuid, p_amount_cents integer, p_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.vs_settings; v_id uuid;
begin
  if not exists (select 1 from public.vs_members where org_id = p_org and user_id = p_user and role in ('owner', 'admin', 'billing')) then
    return jsonb_build_object('error', 'owners_admins_billing_only', 'status', 403);
  end if;
  if (select status from public.vs_orgs where id = p_org) <> 'active' then return jsonb_build_object('error', 'organization_suspended', 'status', 403); end if;
  select * into s from public.vs_settings;
  if p_mode = 'live' and not s.live_payments_enabled then return jsonb_build_object('error', 'live_payments_disabled', 'status', 403); end if;
  if p_amount_cents is null or p_amount_cents < s.min_deposit_cents or p_amount_cents > s.max_deposit_cents then
    return jsonb_build_object('error', 'amount_out_of_range', 'status', 422, 'min_cents', s.min_deposit_cents, 'max_cents', s.max_deposit_cents);
  end if;
  if (select count(*) from public.vs_payments where org_id = p_org and status = 'pending' and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('error', 'too_many_open_checkouts', 'status', 429);
  end if;
  insert into public.vs_payments (org_id, mode, amount_cents, created_by) values (p_org, p_mode, p_amount_cents, p_user) returning id into v_id;
  return jsonb_build_object('payment_id', v_id);
end $$;

create or replace function public.vs_attach_checkout(p_payment uuid, p_session text) returns void
language sql security definer set search_path = '' as $$
  update public.vs_payments set stripe_session_id = p_session where id = p_payment and stripe_session_id is null;
$$;

-- Credit a paid checkout exactly once. Checks the amount Stripe reports against the amount asked for.
create or replace function public.vs_credit_payment(p_event_id text, p_event_type text, p_session text, p_payment_intent text,
  p_amount_total integer, p_currency text, p_livemode boolean, p_receipt_url text, p_invoice_url text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.vs_payments;
begin
  insert into public.vs_stripe_events (event_id, type) values (p_event_id, p_event_type) on conflict do nothing;
  if not found then return jsonb_build_object('duplicate_event', true); end if;
  select * into p from public.vs_payments where stripe_session_id = p_session for update;
  if p.id is null then return jsonb_build_object('error', 'unknown_session'); end if;
  if p.status <> 'pending' then return jsonb_build_object('already', p.status); end if;
  if p_livemode <> (p.mode = 'live') or p_currency <> p.currency or p_amount_total <> p.amount_cents then
    update public.vs_payments set status = 'failed' where id = p.id;
    insert into public.vs_audit (org_id, action, detail) values (p.org_id, 'payment_mismatch',
      jsonb_build_object('payment', p.id, 'amount_total', p_amount_total, 'currency', p_currency, 'livemode', p_livemode));
    return jsonb_build_object('error', 'mismatch');
  end if;
  update public.vs_payments set status = 'paid', stripe_payment_intent = p_payment_intent, receipt_url = p_receipt_url,
    invoice_url = p_invoice_url, credited_at = now() where id = p.id;
  perform public.vs_move(p.org_id, p.mode, case when p.kind = 'auto_topup' then 'auto_topup' else 'purchase' end,
    p.amount_cents::bigint * 10000, 0, null, p.id, p.created_by, null);
  return jsonb_build_object('credited_micros', p.amount_cents::bigint * 10000);
end $$;

create or replace function public.vs_close_checkout(p_event_id text, p_event_type text, p_session text, p_status text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.vs_stripe_events (event_id, type) values (p_event_id, p_event_type) on conflict do nothing;
  if not found then return jsonb_build_object('duplicate_event', true); end if;
  update public.vs_payments set status = p_status where stripe_session_id = p_session and status = 'pending';
  return jsonb_build_object('ok', true);
end $$;

-- A refund made in Stripe takes back up to the unspent credit; anything already spent is recorded for the founders.
create or replace function public.vs_refund_payment(p_event_id text, p_payment_intent text, p_refunded_total integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.vs_payments; b public.vs_balances; v_new integer; v_take bigint;
begin
  insert into public.vs_stripe_events (event_id, type) values (p_event_id, 'charge.refunded') on conflict do nothing;
  if not found then return jsonb_build_object('duplicate_event', true); end if;
  select * into p from public.vs_payments where stripe_payment_intent = p_payment_intent for update;
  if p.id is null then return jsonb_build_object('error', 'unknown_payment'); end if;
  v_new := least(p_refunded_total, p.amount_cents) - p.refunded_cents;
  if v_new <= 0 then return jsonb_build_object('already', true); end if;
  select * into b from public.vs_balances where org_id = p.org_id and mode = p.mode for update;
  v_take := least(v_new::bigint * 10000, b.available_micros);
  if v_take > 0 then perform public.vs_move(p.org_id, p.mode, 'refund', -v_take, 0, null, p.id, null, 'refunded in Stripe'); end if;
  update public.vs_payments set refunded_cents = refunded_cents + v_new,
    status = case when refunded_cents + v_new >= amount_cents then 'refunded' else 'partially_refunded' end where id = p.id;
  if v_take < v_new::bigint * 10000 then
    insert into public.vs_audit (org_id, action, detail) values (p.org_id, 'refund_exceeds_unspent_credit',
      jsonb_build_object('payment', p.id, 'refund_micros', v_new::bigint * 10000, 'taken_micros', v_take));
  end if;
  return jsonb_build_object('taken_micros', v_take);
end $$;

-- Remember the Stripe customer a checkout created, so receipts and later top-ups use one customer.
create or replace function public.vs_set_customer(p_session text, p_customer text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.vs_payments;
begin
  select * into p from public.vs_payments where stripe_session_id = p_session;
  if p.id is null or p_customer is null then return; end if;
  if p.mode = 'test' then update public.vs_orgs set stripe_customer_test = coalesce(stripe_customer_test, p_customer) where id = p.org_id;
  else update public.vs_orgs set stripe_customer_live = coalesce(stripe_customer_live, p_customer) where id = p.org_id; end if;
end $$;

create or replace function public.vs_org_customer(p_org uuid, p_mode text) returns text
language sql stable security definer set search_path = '' as $$
  select case when p_mode = 'test' then stripe_customer_test else stripe_customer_live end from public.vs_orgs where id = p_org;
$$;

create or replace function public.vs_close_autotopup(p_payment uuid, p_status text) returns void
language sql security definer set search_path = '' as $$
  update public.vs_payments set status = p_status where id = p_payment and kind = 'auto_topup' and status = 'pending'
    and p_status in ('failed', 'expired');
$$;

-- Automatic replenishment (off unless vs_settings.auto_topup_enabled). Lists organizations whose
-- available credit is below their threshold, whose monthly cap still has room, and that have no
-- top-up in flight; and opens a pending payment for one of them.
create or replace function public.vs_autotopup_due(p_mode text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('org_id', o.id, 'amount_cents', o.auto_topup_amount_cents,
    'customer', case when p_mode = 'test' then o.stripe_customer_test else o.stripe_customer_live end)), '[]'::jsonb)
  from public.vs_orgs o join public.vs_balances b on b.org_id = o.id and b.mode = p_mode
  cross join public.vs_settings s
  where s.auto_topup_enabled and (p_mode = 'test' or s.live_payments_enabled) and o.status = 'active' and o.auto_topup
    and o.auto_topup_amount_cents >= s.min_deposit_cents and b.available_micros < o.auto_topup_below_micros
    and (case when p_mode = 'test' then o.stripe_customer_test else o.stripe_customer_live end) is not null
    and not exists (select 1 from public.vs_payments p where p.org_id = o.id and p.kind = 'auto_topup' and p.status = 'pending')
    and coalesce((select sum(p.amount_cents) from public.vs_payments p where p.org_id = o.id and p.mode = p_mode and p.kind = 'auto_topup'
      and p.status in ('paid', 'pending', 'partially_refunded') and p.created_at >= date_trunc('month', now())), 0) + o.auto_topup_amount_cents
      <= o.auto_topup_monthly_cap_cents;
$$;

create or replace function public.vs_begin_autotopup(p_org uuid, p_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.vs_orgs; v_id uuid;
begin
  select * into o from public.vs_orgs where id = p_org for update;
  if not exists (select 1 from jsonb_array_elements(public.vs_autotopup_due(p_mode)) e where (e->>'org_id')::uuid = p_org) then
    return jsonb_build_object('error', 'not_due');
  end if;
  insert into public.vs_payments (org_id, mode, kind, amount_cents, created_by) values (p_org, p_mode, 'auto_topup', o.auto_topup_amount_cents, o.created_by)
  returning id into v_id;
  return jsonb_build_object('payment_id', v_id, 'amount_cents', o.auto_topup_amount_cents);
end $$;

create or replace function public.vs_attach_intent(p_payment uuid, p_intent text) returns void
language sql security definer set search_path = '' as $$
  update public.vs_payments set stripe_payment_intent = p_intent where id = p_payment and stripe_payment_intent is null;
$$;

-- Credit an off-session top-up once (payment_intent.succeeded), with the same checks as a checkout.
create or replace function public.vs_credit_intent(p_event_id text, p_intent text, p_amount integer, p_currency text, p_livemode boolean, p_receipt_url text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.vs_payments;
begin
  insert into public.vs_stripe_events (event_id, type) values (p_event_id, 'payment_intent.succeeded') on conflict do nothing;
  if not found then return jsonb_build_object('duplicate_event', true); end if;
  select * into p from public.vs_payments where stripe_payment_intent = p_intent and kind = 'auto_topup' for update;
  if p.id is null then return jsonb_build_object('ignored', true); end if;
  if p.status <> 'pending' then return jsonb_build_object('already', p.status); end if;
  if p_livemode <> (p.mode = 'live') or p_currency <> p.currency or p_amount <> p.amount_cents then
    update public.vs_payments set status = 'failed' where id = p.id;
    return jsonb_build_object('error', 'mismatch');
  end if;
  update public.vs_payments set status = 'paid', receipt_url = p_receipt_url, credited_at = now() where id = p.id;
  perform public.vs_move(p.org_id, p.mode, 'auto_topup', p.amount_cents::bigint * 10000, 0, null, p.id, null, 'automatic replenishment');
  return jsonb_build_object('credited_micros', p.amount_cents::bigint * 10000);
end $$;

create or replace function public.vs_fail_intent(p_event_id text, p_intent text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.vs_stripe_events (event_id, type) values (p_event_id, 'payment_intent.payment_failed') on conflict do nothing;
  if not found then return; end if;
  update public.vs_payments set status = 'failed' where stripe_payment_intent = p_intent and status = 'pending';
end $$;

-- ---------------------------------------------------------------------------------------------------
-- Founders' admin functions

create or replace function public.vs_admin_orgs() returns table (
  id uuid, name text, status text, created_at timestamptz, owner_email text, members bigint, keys bigint,
  live_available bigint, test_available bigint, paid_cents bigint, requests_30d bigint, charged_live_micros bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  return query select o.id, o.name, o.status, o.created_at, (select u.email::text from auth.users u where u.id = o.created_by),
    (select count(*) from public.vs_members m where m.org_id = o.id),
    (select count(*) from public.vs_api_keys k where k.org_id = o.id and k.revoked_at is null),
    coalesce((select b.available_micros from public.vs_balances b where b.org_id = o.id and b.mode = 'live'), 0),
    coalesce((select b.available_micros from public.vs_balances b where b.org_id = o.id and b.mode = 'test'), 0),
    coalesce((select sum(p.amount_cents - p.refunded_cents) from public.vs_payments p where p.org_id = o.id and p.mode = 'live' and p.status in ('paid', 'partially_refunded')), 0)::bigint,
    (select count(*) from public.vs_requests r where r.org_id = o.id and r.created_at > now() - interval '30 days'),
    coalesce((select sum(r.charged_micros) from public.vs_requests r where r.org_id = o.id and r.mode = 'live'), 0)::bigint
  from public.vs_orgs o order by o.created_at desc;
end $$;

create or replace function public.vs_admin_set_status(p_org uuid, p_status text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  update public.vs_orgs set status = p_status where id = p_org;
  insert into public.vs_audit (actor, org_id, action, detail) values (auth.uid(), p_org, 'set_status', jsonb_build_object('status', p_status, 'note', p_note));
end $$;

-- Goodwill credit or correction. A note is required; a debit cannot take the balance below zero.
create or replace function public.vs_admin_adjust(p_org uuid, p_mode text, p_micros bigint, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  if p_note is null or length(trim(p_note)) < 3 then raise exception 'a note is required' using errcode = 'check_violation'; end if;
  if p_micros = 0 or abs(p_micros) > 1000000000 then raise exception 'amount out of range' using errcode = 'check_violation'; end if;
  perform public.vs_move(p_org, p_mode, 'adjustment', p_micros, 0, null, null, auth.uid(), left(p_note, 300));
  insert into public.vs_audit (actor, org_id, action, detail) values (auth.uid(), p_org, 'adjust', jsonb_build_object('mode', p_mode, 'micros', p_micros, 'note', p_note));
end $$;

create or replace function public.vs_admin_set_price(p_endpoint text, p_label text, p_base bigint, p_included integer, p_per_minute bigint, p_est_cost bigint, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  insert into public.vs_prices (endpoint, label, base_micros, included_seconds, per_minute_micros, est_cost_micros, active)
  values (p_endpoint, p_label, p_base, p_included, p_per_minute, p_est_cost, p_active)
  on conflict (endpoint) do update set label = excluded.label, base_micros = excluded.base_micros, included_seconds = excluded.included_seconds,
    per_minute_micros = excluded.per_minute_micros, est_cost_micros = excluded.est_cost_micros, active = excluded.active, updated_at = now();
  insert into public.vs_audit (actor, action, detail) values (auth.uid(), 'set_price', jsonb_build_object('endpoint', p_endpoint, 'base', p_base, 'per_minute', p_per_minute, 'active', p_active));
end $$;

-- The minimum deposit is the one commercial setting the founders may change from the page; the
-- switches that open commercial use are SQL only.
create or replace function public.vs_admin_set_min_deposit(p_cents integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  update public.vs_settings set min_deposit_cents = p_cents, updated_at = now();
  insert into public.vs_audit (actor, action, detail) values (auth.uid(), 'set_min_deposit', jsonb_build_object('cents', p_cents));
end $$;

create or replace function public.vs_admin_add_cost(p_day date, p_provider text, p_micros bigint, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  insert into public.vs_costs (day, provider, amount_micros, note, added_by) values (p_day, p_provider, p_micros, p_note, auth.uid());
end $$;

-- Revenue, usage, costs and profit for a period, by mode. Revenue is money received (paid minus refunded);
-- usage is credit consumed; profit here is usage minus recorded costs and minus estimated compute.
create or replace function public.vs_admin_summary(p_from date, p_to date, p_mode text default 'live') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  select jsonb_build_object(
    'mode', p_mode,
    'received_cents', coalesce((select sum(amount_cents - refunded_cents) from public.vs_payments where mode = p_mode and status in ('paid', 'partially_refunded')
      and credited_at >= p_from and credited_at < p_to + 1), 0),
    'consumed_micros', coalesce((select sum(charged_micros) from public.vs_requests where mode = p_mode and finished_at >= p_from and finished_at < p_to + 1), 0),
    'requests', (select count(*) from public.vs_requests where mode = p_mode and created_at >= p_from and created_at < p_to + 1),
    'failed', (select count(*) from public.vs_requests where mode = p_mode and status = 'failed' and created_at >= p_from and created_at < p_to + 1),
    'estimated_compute_micros', coalesce((select sum(p.est_cost_micros) from public.vs_requests r join public.vs_prices p on p.endpoint = r.endpoint
      where r.mode = p_mode and r.status = 'succeeded' and r.finished_at >= p_from and r.finished_at < p_to + 1), 0),
    'recorded_costs_micros', coalesce((select sum(amount_micros) from public.vs_costs where day >= p_from and day <= p_to), 0),
    'outstanding_credit_micros', coalesce((select sum(available_micros + reserved_micros) from public.vs_balances where mode = p_mode), 0),
    'organizations', (select count(*) from public.vs_orgs),
    'early_access', (select count(*) from public.vs_early_access)
  ) into v;
  return v;
end $$;

-- Rebuild every balance from the ledger and list any that differ (should always be empty).
create or replace function public.vs_ledger_check() returns table (org_id uuid, mode text, available bigint, ledger_available bigint, reserved bigint, ledger_reserved bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_founder() then raise exception 'founders only' using errcode = 'insufficient_privilege'; end if;
  return query select b.org_id, b.mode, b.available_micros, coalesce(sum(l.delta_available), 0)::bigint, b.reserved_micros, coalesce(sum(l.delta_reserved), 0)::bigint
    from public.vs_balances b left join public.vs_ledger l on l.org_id = b.org_id and l.mode = b.mode
    group by b.org_id, b.mode, b.available_micros, b.reserved_micros
    having b.available_micros <> coalesce(sum(l.delta_available), 0) or b.reserved_micros <> coalesce(sum(l.delta_reserved), 0);
end $$;

-- ---------------------------------------------------------------------------------------------------
-- Housekeeping: delete stored results past each organization's retention, and drop old rate counters.
create or replace function public.vs_cleanup() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.vs_requests r set result = null, result_deleted_at = now()
    from public.vs_orgs o where o.id = r.org_id and r.result is not null
    and r.finished_at < now() - make_interval(days => o.retention_days);
  delete from public.vs_rate where minute < now() - interval '1 hour';
  delete from public.vs_ip_rate where minute < now() - interval '2 hours';
  delete from public.vs_payments where status = 'pending' and created_at < now() - interval '2 days';
end $$;

-- ---------------------------------------------------------------------------------------------------
-- Who may call what
do $$
declare f text;
begin
  foreach f in array array[
    'vs_role_in(uuid, text[])', 'vs_member_of(uuid)', 'vs_move(uuid, text, text, bigint, bigint, uuid, uuid, uuid, text)',
    'vs_new_secret(text)', 'vs_create_org(text)', 'vs_my_orgs()', 'vs_rename_org(uuid, text)',
    'vs_update_org_settings(uuid, bigint, integer, boolean, bigint, integer, integer)',
    'vs_create_key(uuid, text, text, text[], bigint, integer)', 'vs_update_key(uuid, text, text[], bigint, integer)',
    'vs_revoke_key(uuid)', 'vs_rotate_key(uuid, integer)', 'vs_usage(uuid, text, integer)', 'vs_delete_result(uuid)',
    'vs_delete_all_results(uuid)', 'vs_invite(uuid, text, text)', 'vs_accept_invite(text)', 'vs_cancel_invite(uuid)',
    'vs_team(uuid)', 'vs_set_role(uuid, uuid, text)', 'vs_remove_member(uuid, uuid)',
    'vs_request_access(text, text, text, text, boolean)',
    'vs_gateway_auth(text, text)', 'vs_gateway_reserve(text, text, text, text, bigint, text)', 'vs_gateway_attach(uuid, text)',
    'vs_gateway_settle(uuid, boolean, numeric, jsonb, text, integer)', 'vs_gateway_mark_running(uuid)',
    'vs_begin_checkout(uuid, uuid, integer, text)', 'vs_attach_checkout(uuid, text)',
    'vs_credit_payment(text, text, text, text, integer, text, boolean, text, text)', 'vs_close_checkout(text, text, text, text)',
    'vs_refund_payment(text, text, integer)',
    'vs_admin_orgs()', 'vs_admin_set_status(uuid, text, text)', 'vs_admin_adjust(uuid, text, bigint, text)',
    'vs_admin_set_price(text, text, bigint, integer, bigint, bigint, boolean)', 'vs_admin_set_min_deposit(integer)',
    'vs_admin_add_cost(date, text, bigint, text)', 'vs_admin_summary(date, date, text)', 'vs_ledger_check()', 'vs_cleanup()',
    'vs_ledger_append_only()', 'vs_request_json(public.vs_requests)', 'vs_gateway_get(uuid, uuid)',
    'vs_gateway_list(uuid, text, integer, timestamptz)', 'vs_gateway_forget(uuid, uuid)', 'vs_gateway_balance(uuid, text)',
    'vs_gateway_usage(uuid, text, integer)', 'vs_gateway_open(integer)', 'vs_gateway_ip_limited(text, integer)',
    'vs_set_customer(text, text)', 'vs_autotopup_due(text)', 'vs_begin_autotopup(uuid, text)', 'vs_attach_intent(uuid, text)',
    'vs_credit_intent(text, text, integer, text, boolean, text)', 'vs_fail_intent(text, text)',
    'vs_org_customer(uuid, text)', 'vs_close_autotopup(uuid, text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  -- signed-in people: the console functions (each checks the role itself)
  foreach f in array array[
    'vs_create_org(text)', 'vs_my_orgs()', 'vs_rename_org(uuid, text)',
    'vs_update_org_settings(uuid, bigint, integer, boolean, bigint, integer, integer)',
    'vs_create_key(uuid, text, text, text[], bigint, integer)', 'vs_update_key(uuid, text, text[], bigint, integer)',
    'vs_revoke_key(uuid)', 'vs_rotate_key(uuid, integer)', 'vs_usage(uuid, text, integer)', 'vs_delete_result(uuid)',
    'vs_delete_all_results(uuid)', 'vs_invite(uuid, text, text)', 'vs_accept_invite(text)', 'vs_cancel_invite(uuid)',
    'vs_team(uuid)', 'vs_set_role(uuid, uuid, text)', 'vs_remove_member(uuid, uuid)',
    'vs_admin_orgs()', 'vs_admin_set_status(uuid, text, text)', 'vs_admin_adjust(uuid, text, bigint, text)',
    'vs_admin_set_price(text, text, bigint, integer, bigint, bigint, boolean)', 'vs_admin_set_min_deposit(integer)',
    'vs_admin_add_cost(date, text, bigint, text)', 'vs_admin_summary(date, date, text)', 'vs_ledger_check()',
    'vs_role_in(uuid, text[])', 'vs_member_of(uuid)'
  ] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.vs_price(text, numeric) to anon, authenticated;
grant execute on function public.vs_public_settings() to anon, authenticated;

-- Hourly cleanup, beside the site's own.
select cron.unschedule(jobid) from cron.job where jobname = 'verisound-cleanup';
select cron.schedule('verisound-cleanup', '23 * * * *', 'select public.vs_cleanup()');
