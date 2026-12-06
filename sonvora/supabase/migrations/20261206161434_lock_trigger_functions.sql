revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.queue_screening() from public, anon, authenticated;
revoke execute on function public.touch() from public, anon, authenticated;
comment on table public.waitlist is 'Early access sign-ups. No client policies on purpose: only the join edge function (service role) reads or writes.';
comment on table public.rate_limits is 'Hashed request buckets for the join edge function. Server only.';
