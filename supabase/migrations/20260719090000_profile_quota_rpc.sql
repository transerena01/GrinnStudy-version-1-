-- Step 9 (Profile page) needs "today's remaining quota." Rather than re-deriving the
-- 2-session/4-hour math client-side (and risking it drifting from the real rule),
-- this mirrors enforce_daily_quota()'s exact counting logic read-only, scoped to
-- auth.uid() internally so a user can only ever query their own quota.
create or replace function public.my_quota_today()
returns table (
  sessions_used int,
  minutes_used numeric,
  sessions_remaining int,
  minutes_remaining numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    count(*)::int as sessions_used,
    coalesce(sum(minutes), 0) as minutes_used,
    greatest(0, 2 - count(*)::int) as sessions_remaining,
    greatest(0, 240 - coalesce(sum(minutes), 0)) as minutes_remaining
  from (
    select extract(epoch from (least(s.expires_at, s.checked_in_at + interval '2 hours') - s.checked_in_at)) / 60 as minutes
    from public.sessions s
    where s.owner_id = auth.uid()
      and s.source = 'walkin'
      and s.checked_in_at::date = current_date
    union all
    select extract(epoch from (r.end_time - r.start_time)) / 60
    from public.reservations r
    where r.user_id = auth.uid()
      and r.reservation_date = current_date
      and r.status not in ('cancelled', 'no_show')
  ) t;
$$;

grant execute on function public.my_quota_today() to authenticated;
