-- Profile, covers, public numbers and account deletion, end to end against the real schema.
-- Runs inside a transaction and rolls back: nothing is left behind. Every row must say true.
-- Run with the Supabase SQL editor or execute_sql. Last run 2026-12-07: 12 of 12 true.
begin;
create temp table r (t text, ok text) on commit drop; grant all on r to anon, authenticated;
insert into auth.users (id, email, raw_user_meta_data, aud, role) values ('11111111-1111-1111-1111-111111111111','probe@example.test','{"full_name":"Probe Artist","picture":"https://evil.example/pixel.gif"}','authenticated','authenticated');
insert into r select 'avatar from bad host dropped at sign-up', (avatar_url is null)::text from public.profiles where id='11111111-1111-1111-1111-111111111111';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}',true);
insert into public.tracks (title, file_path, file_sha256, ai_use, writes_composition, owns_recording) values ('Probe Song','11111111-1111-1111-1111-111111111111/a.wav',repeat('a',64),'none',true,true);
insert into r select 'normal upload works', (count(*)=1)::text from public.tracks where title='Probe Song';
do $$ begin
  begin insert into public.tracks (title, file_path, file_sha256, status) values ('X','11111111-1111-1111-1111-111111111111/b.wav',repeat('b',64),'live'); insert into r values ('live insert refused','FALSE'); exception when others then insert into r values ('live insert refused','true'); end;
  begin insert into public.tracks (title, file_path, file_sha256, reviewer_note) values ('Y','11111111-1111-1111-1111-111111111111/c.wav',repeat('c',64),'fake'); insert into r values ('reviewer note insert refused','FALSE'); exception when others then insert into r values ('reviewer note insert refused','true'); end;
  begin update public.profiles set spotify='javascript:alert(1)' where id=auth.uid(); insert into r values ('bad spotify refused','FALSE'); exception when others then insert into r values ('bad spotify refused','true'); end;
  begin update public.profiles set avatar_url='https://evil.example/p.gif' where id=auth.uid(); insert into r values ('bad avatar refused','FALSE'); exception when others then insert into r values ('bad avatar refused','true'); end;
  begin update public.profiles set website='http://plain.example' where id=auth.uid(); insert into r values ('non-https website refused','FALSE'); exception when others then insert into r values ('non-https website refused','true'); end;
  begin update public.tracks set status='live' where title='Probe Song'; insert into r select 'status update refused', (status<>'live')::text from public.tracks where title='Probe Song'; exception when others then insert into r values ('status update refused','true'); end;
end $$;
update public.profiles set bio='Making music.', genre='Ambient', website='https://example.com/me' where id=auth.uid();
insert into r select 'bio saved', (bio='Making music.')::text from public.profiles where id=auth.uid();
reset role;
update public.tracks set status='live' where title='Probe Song';
create temp table s on commit drop as select public.ensure_slug('11111111-1111-1111-1111-111111111111') slug; grant select on s to anon;
insert into public.pulse_events (artist_id, track_id, type, payload) select owner, id, 'download', '{}' from public.tracks where title='Probe Song';
insert into public.pulse_events (artist_id, track_id, type, payload) select owner, id, 'placement', '{"platform":"tiktok","videoId":"1","evidence":"reported"}' from public.tracks where title='Probe Song';
insert into public.pulse_events (artist_id, track_id, type, payload) select owner, id, 'placement', '{"platform":"tiktok","videoId":"2","evidence":"audio_match"}' from public.tracks where title='Probe Song';
insert into public.pulse_events (artist_id, track_id, type, payload) select owner, id, 'placement', '{"platform":"tiktok","videoId":"2","evidence":"audio_match"}' from public.tracks where title='Probe Song';
set local role anon;
insert into r select 'public numbers: 1 song, 1 download, 1 confirmed video (reported ignored, duplicate once)', (live_songs=1 and downloads=1 and confirmed_videos=1 and bio='Making music.')::text from public.public_artist((select slug from s));
insert into r select 'public song has downloads', (downloads=1)::text from public.public_songs(10, null, 'popular', 0) where title='Probe Song';
reset role;
delete from auth.users where id='11111111-1111-1111-1111-111111111111';
insert into r select 'account delete removes profile, songs and events', (not exists(select 1 from public.profiles where id='11111111-1111-1111-1111-111111111111') and not exists(select 1 from public.tracks where title='Probe Song') and not exists(select 1 from public.pulse_events where artist_id='11111111-1111-1111-1111-111111111111'))::text;
select * from r;
rollback;
