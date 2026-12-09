-- TRACE's trigger functions run only as triggers: nobody calls them through the API.
revoke execute on function public.trace_on_insert(), public.trace_on_update(), public.trace_no_edit(), public.claim_staff_invite() from public, anon, authenticated;
