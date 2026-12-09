-- SONVORA positive controls for rls-probes.sql: what an artist IS allowed must work, or the
-- probes' "blocked" could just mean a broken probe. Rolled back. Expected output:
--   reads own songs 2 · reads reviewer note · waiting_on_service true · edits permissions true
--   make_live "live live_at set=true reviewed_at set=true" · unpublish approved · appeal open
--   make_live gives an address (a slug) · visitor opens the live song 1 · finds it in the list 1
--   opens the artist page 1 · lists the artist's songs 1
--   withdraw withdrawn · delete_my_account "0 users, 0 tracks, 0 appeals"
begin;
create temp table ok (name text, result text) on commit drop;
grant all on ok to authenticated, anon;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-a@example.invalid', '{"full_name":"Probe A"}', now(), now());
insert into public.tracks (id, owner, title, file_path, file_sha256, writes_composition, owns_recording, ai_use)
values ('PROBE-A', '00000000-0000-4000-8000-00000000000a', 'A song', '00000000-0000-4000-8000-00000000000a/x.wav', repeat('a',64), true, true, 'none'),
       ('PROBE-D', '00000000-0000-4000-8000-00000000000a', 'D song', '00000000-0000-4000-8000-00000000000a/d.wav', repeat('d',64), true, true, 'none');
update public.screening_jobs set error = 'VERISOUND not configured', status = 'queued' where track_id = 'PROBE-A';
update public.tracks set status = 'approved' where id = 'PROBE-A';
update public.tracks set status = 'declined', reviewer_note = 'Sounds like a known recording' where id = 'PROBE-D';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into ok select 'reads own songs', count(*)::text from public.tracks;
insert into ok select 'reads reviewer note', reviewer_note from public.tracks where id = 'PROBE-D';
insert into ok select 'screening state waiting_on_service', waiting_on_service::text from public.my_screening_state() where track_id = 'PROBE-A';
update public.tracks set allow_online_video = true where id = 'PROBE-A';
insert into ok select 'edits permissions', allow_online_video::text from public.tracks where id = 'PROBE-A';
select public.make_live('PROBE-A');
insert into ok select 'make_live', status || ' live_at set=' || (live_at is not null)::text || ' reviewed_at set=' || (reviewed_at is not null)::text from public.tracks where id = 'PROBE-A';
-- the public catalogue: a visitor with no account sees the live song and its artist, nothing private
reset role;
select set_config('probe.slug', (select slug from public.profiles where id = '00000000-0000-4000-8000-00000000000a'), true);
insert into ok select 'make_live gives the artist an address', coalesce(current_setting('probe.slug'), 'none');
set local role anon;
insert into ok select 'visitor opens the live song', count(*)::text from public.public_song('PROBE-A');
insert into ok select 'visitor finds it in the list', count(*)::text from public.public_songs(100) where id = 'PROBE-A';
insert into ok select 'visitor opens the artist page', count(*)::text from public.public_artist(current_setting('probe.slug'));
insert into ok select 'visitor lists the artist''s songs', count(*)::text from public.public_songs(100, current_setting('probe.slug'));
reset role;
set local role authenticated;
select public.unpublish('PROBE-A');
insert into ok select 'unpublish', status from public.tracks where id = 'PROBE-A';
select public.appeal_track('PROBE-D', 'This is my own recording, I can send stems.');
insert into ok select 'appeal', status from public.appeals where track_id = 'PROBE-D';
select public.withdraw_track('PROBE-A');
insert into ok select 'withdraw', status from public.tracks where id = 'PROBE-A';
select public.delete_my_account();
reset role;
insert into ok select 'delete_my_account removes everything', (select count(*) from auth.users where id = '00000000-0000-4000-8000-00000000000a')::text || ' users, ' || (select count(*) from public.tracks where id like 'PROBE-%')::text || ' tracks, ' || (select count(*) from public.appeals)::text || ' appeals';
select * from ok;
rollback;
