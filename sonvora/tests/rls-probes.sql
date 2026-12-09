-- SONVORA security probes: every attempt here must fail. Run the whole file in one go
-- (Supabase SQL editor or MCP execute_sql). It builds two throwaway artists inside a
-- transaction, tries each forbidden thing as them, and rolls everything back.
-- Output: one row per probe, verdict 'blocked' or 'LEAKED'. Any 'LEAKED' fails the gate.
begin;

create temp table probe (name text, verdict text) on commit drop;
grant all on probe to authenticated, anon;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-a@example.invalid', '{"full_name":"Probe A"}', now(), now()),
       ('00000000-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-b@example.invalid', '{"full_name":"Probe B"}', now(), now());

insert into public.tracks (id, owner, title, file_path, file_sha256, writes_composition, owns_recording, ai_use)
values ('PROBE-A', '00000000-0000-4000-8000-00000000000a', 'A song', '00000000-0000-4000-8000-00000000000a/x.wav', repeat('a',64), true, true, 'none'),
       ('PROBE-B', '00000000-0000-4000-8000-00000000000b', 'B song', '00000000-0000-4000-8000-00000000000b/x.wav', repeat('b',64), true, true, 'none');
update public.screening_jobs set report = '{"secret":1}', error = 'secret error' where track_id in ('PROBE-A','PROBE-B');
update public.tracks set status = 'declined', reviewer_note = 'reason' where id = 'PROBE-B';
insert into public.appeals (track_id, owner, message) values ('PROBE-B', '00000000-0000-4000-8000-00000000000b', 'please look again');
-- the public catalogue: an approved song with nothing ticked, and an artist with an address but nothing live
insert into public.tracks (id, owner, title, file_path, file_sha256, writes_composition, owns_recording, ai_use)
values ('PROBE-E', '00000000-0000-4000-8000-00000000000a', 'E song', '00000000-0000-4000-8000-00000000000a/e.wav', repeat('e',64), true, true, 'none');
update public.tracks set status = 'approved' where id = 'PROBE-E';
update public.profiles set slug = 'probe-b-artist' where id = '00000000-0000-4000-8000-00000000000b';
insert into storage.objects (bucket_id, name, owner) values ('recordings', '00000000-0000-4000-8000-00000000000a/x.wav', '00000000-0000-4000-8000-00000000000a');

-- try something; 'blocked' if it raises or touches nothing
create or replace function pg_temp.try(p_name text, p_sql text) returns void language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  insert into probe values (p_name, case when n = 0 then 'blocked' else 'LEAKED' end);
exception when others then
  insert into probe values (p_name, 'blocked');
end $$;
-- a read is blocked when it returns no rows
create or replace function pg_temp.sees(p_name text, p_sql text) returns void language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || p_sql || ') q' into n;
  insert into probe values (p_name, case when n = 0 then 'blocked' else 'LEAKED' end);
exception when others then
  insert into probe values (p_name, 'blocked');
end $$;

-- ---- a visitor
set local role anon;
select pg_temp.sees('visitor reads tracks', 'select 1 from public.tracks');
select pg_temp.sees('visitor reads profiles', 'select 1 from public.profiles');
select pg_temp.sees('visitor reads waitlist', 'select 1 from public.waitlist');
select pg_temp.sees('visitor reads appeals', 'select 1 from public.appeals');
select pg_temp.sees('visitor reads screening state', 'select 1 from public.my_screening_state()');
select pg_temp.try('visitor calls make_live', 'select public.make_live(''PROBE-A'')');
select pg_temp.sees('visitor reads a song that is not live', 'select 1 from public.public_song(''PROBE-A'')');
select pg_temp.sees('visitor reads an approved song not made live', 'select 1 from public.public_song(''PROBE-E'')');
select pg_temp.sees('visitor lists songs that are not live', 'select 1 from public.public_songs(100) where id like ''PROBE-%''');
select pg_temp.sees('visitor reads an artist with nothing live', 'select 1 from public.public_artist(''probe-b-artist'')');
select pg_temp.sees('visitor reads pulse events', 'select 1 from public.pulse_events');
select pg_temp.try('visitor gives an artist an address', 'select public.ensure_slug(''00000000-0000-4000-8000-00000000000a'')');
reset role;

-- ---- artist A
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select pg_temp.sees('artist reads another artist''s song', 'select 1 from public.tracks where id = ''PROBE-B''');
select pg_temp.sees('artist reads another artist''s profile', 'select 1 from public.profiles where id = ''00000000-0000-4000-8000-00000000000b''');
select pg_temp.sees('artist reads another artist''s appeal', 'select 1 from public.appeals');
select pg_temp.sees('artist reads another artist''s screening', 'select 1 from public.my_screening_state() where track_id = ''PROBE-B''');
select pg_temp.sees('artist reads the screening report', 'select report from public.screening_jobs');
select pg_temp.sees('artist reads the screening error', 'select error from public.screening_jobs');
select pg_temp.try('artist sets own status', 'update public.tracks set status = ''approved'' where id = ''PROBE-A''');
select pg_temp.try('artist writes reviewer note', 'update public.tracks set reviewer_note = ''fine'' where id = ''PROBE-A''');
select pg_temp.try('artist inserts an approved song', 'insert into public.tracks (id, owner, title, file_path, file_sha256, writes_composition, owns_recording, ai_use, status) values (''PROBE-C'', ''00000000-0000-4000-8000-00000000000a'', ''c'', ''00000000-0000-4000-8000-00000000000a/c.wav'', repeat(''c'',64), true, true, ''none'', ''approved'')');
select pg_temp.try('artist inserts into another folder', 'insert into public.tracks (id, owner, title, file_path, file_sha256, writes_composition, owns_recording, ai_use) values (''PROBE-D'', ''00000000-0000-4000-8000-00000000000a'', ''d'', ''00000000-0000-4000-8000-00000000000b/d.wav'', repeat(''d'',64), true, true, ''none'')');
select pg_temp.try('artist makes an unapproved song live', 'select public.make_live(''PROBE-A'')');
select pg_temp.try('artist makes another artist''s song live', 'select public.make_live(''PROBE-B'')');
select pg_temp.try('artist appeals another artist''s song', 'select public.appeal_track(''PROBE-B'', ''this is not mine at all'')');
select pg_temp.try('artist withdraws another artist''s song', 'select public.withdraw_track(''PROBE-B'')');
select pg_temp.try('artist writes appeals directly', 'insert into public.appeals (track_id, owner, message) values (''PROBE-A'', ''00000000-0000-4000-8000-00000000000a'', ''direct insert attempt'')');
select pg_temp.try('artist writes pulse events', 'insert into public.pulse_events (artist_id, type) values (''00000000-0000-4000-8000-00000000000a'', ''download'')');
select pg_temp.try('artist claims a screening job', 'select public.claim_screening_job()');
select pg_temp.try('artist deletes account with recordings left', 'select public.delete_my_account()');
select pg_temp.try('artist deletes another artist''s song', 'delete from public.tracks where id = ''PROBE-B''');
select pg_temp.try('artist updates another artist''s song', 'update public.tracks set title = ''x'' where id = ''PROBE-B''');
select pg_temp.try('artist makes a song live with no use ticked', 'select public.make_live(''PROBE-E'')');
select pg_temp.try('artist picks their own address', 'update public.profiles set slug = ''someone-famous'' where id = ''00000000-0000-4000-8000-00000000000a''');
select pg_temp.try('artist changes the email on their profile', 'update public.profiles set email = ''x@example.invalid'' where id = ''00000000-0000-4000-8000-00000000000a''');
select pg_temp.try('artist takes another artist''s address', 'select public.ensure_slug(''00000000-0000-4000-8000-00000000000b'')');
reset role;

-- ---- artist B: a declined song is closed to edits
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select pg_temp.try('artist edits a declined song', 'update public.tracks set title = ''x'' where id = ''PROBE-B''');
select pg_temp.try('artist opens a second appeal', 'select public.appeal_track(''PROBE-B'', ''and another one please'')');
reset role;

select name, verdict from probe order by verdict desc, name;
rollback;
