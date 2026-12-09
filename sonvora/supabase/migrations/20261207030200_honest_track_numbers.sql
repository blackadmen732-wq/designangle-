-- Song numbers start at 1: SON-04821 on the first song would suggest thousands before it.
alter sequence public.track_number restart with 1 minvalue 1;
