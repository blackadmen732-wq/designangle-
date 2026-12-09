-- A column-level revoke does nothing while a table-level grant stands (found by the probe
-- 'artist picks their own address'). Artists may change only these profile fields.
revoke update on public.profiles from authenticated, anon;
grant update (display_name, artist_name, avatar_url, instagram, tiktok, youtube, spotify, onboarded_at) on public.profiles to authenticated;
