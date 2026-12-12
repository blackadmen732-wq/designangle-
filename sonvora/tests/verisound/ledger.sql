-- VERISOUND platform: the money and access rules, checked end to end on a local copy.
-- Every check is an ASSERT; the run stops at the first one that fails. Prints "VERISOUND ledger: N checks passed".
-- Users: A (owner), B (developer in A's organization), C (outsider), F (founder).
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-4000-8000-0000000000a1', 'a@example.invalid', now()),
  ('00000000-0000-4000-8000-0000000000b1', 'b@example.invalid', now()),
  ('00000000-0000-4000-8000-0000000000c1', 'c@example.invalid', now()),
  ('00000000-0000-4000-8000-0000000000f1', 'f@example.invalid', now());
insert into public.founders values ('00000000-0000-4000-8000-0000000000f1');
grant usage on schema public to postgres;

create temp table t_state (k text primary key, v text);
create temp table t_count (n int); insert into t_count values (0);
grant all on t_state, t_count to authenticated;

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.as_service() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', false);
end $$;
create or replace function pg_temp.ok(cond boolean, what text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FAILED: %', what; end if;
  update t_count set n = n + 1;
end $$;
create or replace function pg_temp.fails(sql text, what text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    update t_count set n = n + 1;
    return;
  end;
  raise exception 'FAILED (should have been refused): %', what;
end $$;
create or replace function pg_temp.bal(o uuid, m text) returns text language sql as $$
  select available_micros || '/' || reserved_micros from public.vs_balances where org_id = o and mode = m $$;
create or replace function pg_temp.sha(s text) returns text language sql as $$ select encode(extensions.digest(s, 'sha256'), 'hex') $$;
create or replace function pg_temp.get(k text) returns text language sql as $$ select v from t_state where t_state.k = $1 $$;
create or replace function pg_temp.put(k text, v text) returns void language sql as $$
  insert into t_state values (k, v) on conflict (k) do update set v = excluded.v $$;

do $$
declare A text := '00000000-0000-4000-8000-0000000000a1'; B text := '00000000-0000-4000-8000-0000000000b1';
  C text := '00000000-0000-4000-8000-0000000000c1'; F text := '00000000-0000-4000-8000-0000000000f1';
  org uuid; org2 uuid; j jsonb; k_test text; k_live text; k_id uuid; req uuid; req2 uuid; pay uuid; tok text; n int; s text;
begin
  -- organizations and trial credit
  perform pg_temp.as_user(A);
  org := public.vs_create_org('Acme Audio');
  org2 := public.vs_create_org('Acme Two');
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '500000/0', 'first org gets 10 trial analyses in test (' || pg_temp.bal(org, 'test') || ')');
  perform pg_temp.ok(pg_temp.bal(org, 'live') = '500000/0', 'and in live');
  perform pg_temp.ok(pg_temp.bal(org2, 'test') = '0/0', 'second org gets no trial');
  perform pg_temp.ok((select count(*) from public.vs_my_orgs()) = 2, 'owner lists both orgs');

  -- team: invite B as developer; C cannot accept B's invite
  tok := public.vs_invite(org, 'B@example.invalid', 'developer');
  perform pg_temp.put('tok', tok);
  perform pg_temp.as_user(C);
  perform pg_temp.fails(format('select public.vs_accept_invite(%L)', tok), 'outsider accepts someone else''s invite');
  perform pg_temp.ok((select count(*) from public.vs_orgs) = 0, 'outsider sees no organizations');
  perform pg_temp.ok((select count(*) from public.vs_balances) = 0, 'outsider sees no balances');
  perform pg_temp.fails(format('select public.vs_create_key(%L, ''x'', ''test'', null)', org), 'outsider creates a key');
  perform pg_temp.as_user(B);
  perform pg_temp.ok(public.vs_accept_invite(tok) = org, 'invited address accepts');
  perform pg_temp.fails(format('select public.vs_accept_invite(%L)', tok), 'invite used twice');
  perform pg_temp.fails(format('select public.vs_invite(%L, ''d@example.invalid'', ''admin'')', org), 'developer invites people');
  perform pg_temp.fails(format('select public.vs_set_role(%L, %L, ''owner'')', org, B), 'developer makes themself owner');

  -- keys: developer creates a test key; the hash is not readable; direct writes refused
  j := public.vs_create_key(org, 'Server', 'test', array['analyses:write', 'analyses:read']);
  k_test := j->>'secret'; k_id := (j->>'id')::uuid;
  perform pg_temp.put('k_test', k_test);
  perform pg_temp.ok(k_test like 'vs_test_%' and length(k_test) = 48, 'test key format ' || k_test);
  perform pg_temp.ok((select prefix from public.vs_api_keys where id = k_id) = left(k_test, 12), 'prefix shown');
  perform pg_temp.fails('select key_sha256 from public.vs_api_keys', 'member reads key hashes');
  perform pg_temp.fails(format('insert into public.vs_ledger (org_id, mode, kind, delta_available, delta_reserved, available_after, reserved_after) values (%L, ''test'', ''adjustment'', 1, 0, 1, 0)', org), 'member writes the ledger');
  perform pg_temp.fails(format('update public.vs_balances set available_micros = 999999999 where org_id = %L', org), 'member edits a balance');
  perform pg_temp.fails(format('select public.vs_move(%L, ''test'', ''adjustment'', 1000000, 0)', org), 'member calls vs_move');
  perform pg_temp.fails(format('select public.vs_gateway_reserve(%L, ''analysis.standard'', null, null, 10, null)', pg_temp.sha(k_test)), 'member calls the gateway');
  perform pg_temp.fails(format('select public.vs_admin_adjust(%L, ''test'', 1000000, ''free money'')', org), 'non-founder adjusts');
  perform pg_temp.fails(format('select public.vs_update_org_settings(%L, null, 7, true, 0, 1000, 5000)', org), 'developer changes org settings');
  j := public.vs_create_key(org, 'Live', 'live', array['analyses:write']);
  k_live := j->>'secret';
  perform pg_temp.put('k_live', k_live);

  -- gateway: reserve, capture, release
  perform pg_temp.as_service();
  j := public.vs_gateway_reserve(pg_temp.sha(k_test), 'analysis.standard', null, repeat('a', 64), 1000, null);
  req := (j->>'request_id')::uuid;
  perform pg_temp.ok(req is not null and (j->>'reserved_micros')::bigint = 100000, 'reserve holds the price of the longest allowed audio: ' || j::text);
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '400000/100000', 'available moves to reserved');
  j := public.vs_gateway_settle(req, true, 125, '{"outcome":"sample"}', null);
  perform pg_temp.ok((j->>'charged_micros')::bigint = 50000, 'a 125-second file costs the base price');
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '450000/0', 'unused hold returned: ' || pg_temp.bal(org, 'test'));
  j := public.vs_gateway_settle(req, false, null, null, 'late failure');
  perform pg_temp.ok((j->>'settled')::boolean = false and pg_temp.bal(org, 'test') = '450000/0', 'settling twice changes nothing');

  j := public.vs_gateway_reserve(pg_temp.sha(k_test), 'analysis.standard', null, repeat('b', 64), 1000, null);
  req := (j->>'request_id')::uuid;
  j := public.vs_gateway_settle(req, true, 431, '{}', null);
  perform pg_temp.ok((j->>'charged_micros')::bigint = 80000, 'a 431-second file costs base plus three started minutes');
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '370000/0', 'balance after the longer file');

  j := public.vs_gateway_reserve(pg_temp.sha(k_test), 'analysis.standard', null, repeat('c', 64), 1000, null);
  req := (j->>'request_id')::uuid;
  perform public.vs_gateway_settle(req, false, null, null, 'engine could not read the audio', 422);
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '370000/0', 'a failed analysis costs nothing');
  perform pg_temp.ok((select status from public.vs_requests where id = req) = 'failed', 'failure recorded');

  -- idempotency
  j := public.vs_gateway_reserve(pg_temp.sha(k_test), 'analysis.standard', 'order-1', repeat('d', 64), 1000, null);
  req := (j->>'request_id')::uuid;
  j := public.vs_gateway_reserve(pg_temp.sha(k_test), 'analysis.standard', 'order-1', repeat('d', 64), 1000, null);
  perform pg_temp.ok((j->>'request_id')::uuid = req and (j->>'replayed')::boolean, 'same Idempotency-Key returns the same request');
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '270000/100000', 'and holds credit once');
  j := public.vs_gateway_reserve(pg_temp.sha(k_test), 'analysis.standard', 'order-1', repeat('e', 64), 1000, null);
  perform pg_temp.ok(j->>'error' = 'idempotency_key_reused', 'same key with different audio refused');
  perform public.vs_gateway_settle(req, true, 60, '{}', null);

  -- not enough credit: refused, nothing left behind
  select count(*) into n from public.vs_requests;
  perform public.vs_move(org, 'test', 'adjustment', -(select available_micros from public.vs_balances where org_id = org and mode = 'test') + 99999, 0, null, null, null, 'test drain');
  j := public.vs_gateway_reserve(pg_temp.sha(k_test), 'analysis.standard', null, repeat('f', 64), 1000, null);
  perform pg_temp.ok(j->>'error' = 'insufficient_credits', 'reserve refused when available < hold: ' || j::text);
  perform pg_temp.ok((select count(*) from public.vs_requests) = n, 'no request row left behind');
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '99999/0', 'balance untouched');
  perform pg_temp.fails(format('select public.vs_move(%L, ''test'', ''adjustment'', -100000, 0)', org), 'balance below zero');

  -- live keys stay off
  j := public.vs_gateway_reserve(pg_temp.sha(k_live), 'analysis.standard', null, repeat('a', 64), 1000, null);
  perform pg_temp.ok(j->>'error' = 'live_access_disabled', 'live key refused while commercial access is off');

  -- checkout and Stripe webhooks (test mode)
  j := public.vs_begin_checkout(A::uuid, org, 100, 'test');
  perform pg_temp.ok(j->>'error' = 'amount_out_of_range', 'below the minimum deposit refused');
  j := public.vs_begin_checkout(B::uuid, org, 2000, 'test');
  perform pg_temp.ok(j->>'error' = 'owners_admins_billing_only', 'developer cannot buy credit');
  j := public.vs_begin_checkout(C::uuid, org, 2000, 'test');
  perform pg_temp.ok(j->>'error' = 'owners_admins_billing_only', 'outsider cannot buy credit for the org');
  j := public.vs_begin_checkout(A::uuid, org, 2000, 'live');
  perform pg_temp.ok(j->>'error' = 'live_payments_disabled', 'live payments off');
  j := public.vs_begin_checkout(A::uuid, org, 2000, 'test');
  pay := (j->>'payment_id')::uuid;
  perform public.vs_attach_checkout(pay, 'cs_test_1');
  j := public.vs_credit_payment('evt_1', 'checkout.session.completed', 'cs_test_1', 'pi_1', 2000, 'usd', false, null, null);
  perform pg_temp.ok((j->>'credited_micros')::bigint = 20000000, '$20.00 becomes 20,000,000 micro-dollars');
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '20099999/0', 'credited once');
  j := public.vs_credit_payment('evt_1', 'checkout.session.completed', 'cs_test_1', 'pi_1', 2000, 'usd', false, null, null);
  perform pg_temp.ok((j->>'duplicate_event')::boolean, 'the same webhook event is ignored');
  j := public.vs_credit_payment('evt_2', 'checkout.session.async_payment_succeeded', 'cs_test_1', 'pi_1', 2000, 'usd', false, null, null);
  perform pg_temp.ok(j->>'already' = 'paid' and pg_temp.bal(org, 'test') = '20099999/0', 'a second event for a paid checkout credits nothing');
  j := public.vs_begin_checkout(A::uuid, org, 3000, 'test');
  perform public.vs_attach_checkout((j->>'payment_id')::uuid, 'cs_test_2');
  j := public.vs_credit_payment('evt_3', 'checkout.session.completed', 'cs_test_2', 'pi_2', 1, 'usd', false, null, null);
  perform pg_temp.ok(j->>'error' = 'mismatch' and pg_temp.bal(org, 'test') = '20099999/0', 'an amount that differs from the checkout is not credited');
  j := public.vs_begin_checkout(A::uuid, org, 3000, 'test');
  perform public.vs_attach_checkout((j->>'payment_id')::uuid, 'cs_test_3');
  j := public.vs_credit_payment('evt_4', 'checkout.session.completed', 'cs_test_3', 'pi_3', 3000, 'usd', true, null, null);
  perform pg_temp.ok(j->>'error' = 'mismatch', 'a live-mode event for a test checkout is not credited');
  j := public.vs_refund_payment('evt_5', 'pi_1', 500);
  perform pg_temp.ok((j->>'taken_micros')::bigint = 5000000 and pg_temp.bal(org, 'test') = '15099999/0', 'a $5 refund removes $5 of credit');
  perform pg_temp.ok((select status from public.vs_payments where id = pay) = 'partially_refunded', 'payment marked partly refunded');
  j := public.vs_refund_payment('evt_5', 'pi_1', 500);
  perform pg_temp.ok((j->>'duplicate_event')::boolean, 'refund event counted once');

  -- spending limit per key, rate limit, revoke and rotate
  perform pg_temp.as_user(A);
  j := public.vs_create_key(org, 'Limited', 'test', array['analyses:write'], 150000, 3);
  perform pg_temp.put('k_lim', j->>'secret');
  perform pg_temp.as_service();
  s := pg_temp.sha(pg_temp.get('k_lim'));
  j := public.vs_gateway_reserve(s, 'analysis.standard', null, repeat('1', 64), 1000, null);
  perform public.vs_gateway_settle((j->>'request_id')::uuid, true, 30, '{}', null);
  j := public.vs_gateway_reserve(s, 'analysis.standard', null, repeat('2', 64), 1000, null);
  perform pg_temp.ok(j ? 'request_id', 'second call fits the $0.15 monthly key limit (0.05 spent + 0.10 held)');
  req2 := (j->>'request_id')::uuid;
  j := public.vs_gateway_reserve(s, 'analysis.standard', null, repeat('3', 64), 1000, null);
  perform pg_temp.ok(j->>'error' = 'key_spending_limit', 'third call over the key limit refused: ' || j::text);
  j := public.vs_gateway_auth(s, 'analyses:write');
  perform pg_temp.ok(j->>'error' = 'rate_limited', 'fourth call in a minute over the 3-per-minute limit');
  j := public.vs_gateway_auth(s, 'usage:read');
  perform pg_temp.ok(j->>'error' in ('missing_scope', 'rate_limited'), 'scope not granted');
  perform public.vs_gateway_settle(req2, false, null, null, 'cleanup');

  perform pg_temp.as_user(B);
  j := public.vs_rotate_key((select id from public.vs_api_keys where prefix = left(pg_temp.get('k_test'), 12)), 0);
  perform pg_temp.put('k_new', j->>'secret');
  perform pg_temp.as_service();
  perform pg_temp.ok(public.vs_gateway_auth(pg_temp.sha(pg_temp.get('k_test')), 'analyses:read')->>'error' = 'invalid_key', 'rotated key with no grace stops at once');
  perform pg_temp.ok(public.vs_gateway_auth(pg_temp.sha(pg_temp.get('k_new')), 'analyses:read') ? 'key_id', 'the new key works');
  perform pg_temp.as_user(B);
  perform public.vs_revoke_key((select id from public.vs_api_keys where prefix = left(pg_temp.get('k_new'), 12)));
  perform pg_temp.as_service();
  perform pg_temp.ok(public.vs_gateway_auth(pg_temp.sha(pg_temp.get('k_new')), 'analyses:read')->>'error' = 'invalid_key', 'revoked key refused');

  -- results deletion; outsiders and founders cannot read results
  perform pg_temp.as_user(C);
  perform pg_temp.ok((select count(*) from public.vs_requests) = 0, 'outsider sees no requests');
  perform pg_temp.as_user(F);
  perform pg_temp.ok((select count(*) from public.vs_requests) = 0, 'founder does not read customer results');
  perform pg_temp.ok((select count(*) from public.vs_admin_orgs()) = 2, 'founder lists customers');
  perform public.vs_admin_adjust(org, 'test', 1000000, 'goodwill test credit');
  perform pg_temp.ok(pg_temp.bal(org, 'test') = '16049999/0', 'founder adjustment applied');
  perform pg_temp.fails(format('select public.vs_admin_adjust(%L, ''test'', -999999999, ''take everything'')', org), 'adjustment below zero');
  perform pg_temp.fails(format('select public.vs_admin_adjust(%L, ''test'', 1, '''')', org), 'adjustment without a note');
  j := public.vs_admin_summary(current_date - 1, current_date, 'test');
  perform pg_temp.ok((j->>'received_cents')::int = 1500 and (j->>'consumed_micros')::bigint = 230000, 'summary: $15 received net, $0.23 used: ' || j::text);
  perform pg_temp.as_user(A);
  perform pg_temp.ok(public.vs_delete_all_results(org) >= 1, 'owner deletes stored results');
  perform pg_temp.ok((select count(*) from public.vs_requests where result is not null) = 0, 'no results left');
  perform pg_temp.fails(format('select public.vs_update_org_settings(%L, null, 7, true, 0, 1000, 5000)', org), 'automatic replenishment while switched off');
  perform public.vs_update_org_settings(org, 2000000, 0, false, 0, 0, 0);
  perform pg_temp.ok((select monthly_limit_micros from public.vs_orgs where id = org) = 2000000, 'owner sets a monthly limit');

  -- the ledger cannot be edited and always adds up
  perform pg_temp.as_service();
  perform pg_temp.fails('update public.vs_ledger set delta_available = 0', 'ledger rows updated');
  perform pg_temp.fails('delete from public.vs_ledger', 'ledger rows deleted');
  perform pg_temp.ok((select count(*) from public.vs_ledger_check()) = 0, 'every balance equals the sum of its ledger');
  perform pg_temp.ok((select count(*) from public.vs_balances where available_micros < 0 or reserved_micros < 0) = 0, 'no negative balance');
  perform pg_temp.ok((select coalesce(sum(reserved_micros), 0) from public.vs_balances) = 0, 'nothing left on hold after every request settled');
end $$;


-- gateway reads, the public address limit, and automatic replenishment (switched on here only to test it)
do $$
declare A text := '00000000-0000-4000-8000-0000000000a1'; C text := '00000000-0000-4000-8000-0000000000c1';
  org uuid; other uuid; j jsonb; req uuid; pay uuid;
begin
  perform pg_temp.as_service();
  select id into org from public.vs_orgs where name = 'Acme Audio';
  select id into other from public.vs_orgs where name = 'Acme Two';
  select id into req from public.vs_requests where org_id = org order by created_at limit 1;
  perform pg_temp.ok(public.vs_gateway_get(org, req)->>'id' = req::text, 'gateway reads its own org''s request');
  perform pg_temp.ok(public.vs_gateway_get(other, req) is null, 'another org cannot read it by id');
  perform pg_temp.ok(not (public.vs_gateway_get(org, req) ? 'ip_hash'), 'no hashed address in responses');
  perform pg_temp.ok(jsonb_array_length(public.vs_gateway_list(org, 'test', 100, null)) >= 5, 'list returns the org''s requests');
  perform pg_temp.ok(jsonb_array_length(public.vs_gateway_list(other, 'test', 100, null)) = 0, 'and none to another org');
  perform pg_temp.ok(public.vs_gateway_forget(other, req) is null, 'another org cannot delete it');
  perform pg_temp.ok((public.vs_gateway_balance(org, 'live')->>'available_usd')::numeric = 0.5, 'live balance $0.50 trial');
  perform pg_temp.ok((public.vs_gateway_usage(org, 'test', 30)->>'requests')::int >= 5, 'usage counts requests');
  perform pg_temp.ok(jsonb_array_length(public.vs_gateway_open(0)) = 0, 'no open requests');
  perform pg_temp.ok(not public.vs_gateway_ip_limited('ip:x', 2) and not public.vs_gateway_ip_limited('ip:x', 2) and public.vs_gateway_ip_limited('ip:x', 2), 'third hit in an hour over a limit of 2');

  -- automatic replenishment: nothing happens while the global switch is off
  update public.vs_orgs set auto_topup = true, auto_topup_below_micros = 100000000, auto_topup_amount_cents = 1000,
    auto_topup_monthly_cap_cents = 1500, stripe_customer_test = 'cus_test' where id = org;
  perform pg_temp.ok(jsonb_array_length(public.vs_autotopup_due('test')) = 0, 'no top-up while switched off');
  update public.vs_settings set auto_topup_enabled = true;
  perform pg_temp.ok(jsonb_array_length(public.vs_autotopup_due('test')) = 1, 'due once switched on and below threshold');
  perform pg_temp.ok(jsonb_array_length(public.vs_autotopup_due('live')) = 0, 'never in live while live payments are off');
  j := public.vs_begin_autotopup(org, 'test'); pay := (j->>'payment_id')::uuid;
  perform pg_temp.ok(pay is not null, 'top-up payment opened');
  perform pg_temp.ok(public.vs_begin_autotopup(org, 'test')->>'error' = 'not_due', 'only one top-up in flight');
  perform public.vs_attach_intent(pay, 'pi_auto_1');
  j := public.vs_credit_intent('evt_a1', 'pi_auto_1', 1000, 'usd', false, null);
  perform pg_temp.ok((j->>'credited_micros')::bigint = 10000000, 'top-up credited');
  perform pg_temp.ok((public.vs_credit_intent('evt_a1', 'pi_auto_1', 1000, 'usd', false, null)->>'duplicate_event')::boolean, 'credited once');
  perform pg_temp.ok(public.vs_begin_autotopup(org, 'test')->>'error' = 'not_due', 'monthly cap of $15 leaves no room for a second $10');
  update public.vs_settings set auto_topup_enabled = false;
  perform pg_temp.ok((select count(*) from public.vs_ledger_check()) = 0, 'ledger still adds up');
end $$;

select 'VERISOUND ledger: ' || n || ' checks passed' as result from t_count;
