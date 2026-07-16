-- Enforces "max 2 sessions per user per day, 2 hours each, 4h/day ceiling" at the
-- database layer — not the UI — per spec. Walk-in sessions and reservations share one
-- daily budget, so this one function is attached as a trigger to both tables. It is
-- security definer so the count sees ALL of the user's rows for the day regardless of
-- the calling client's RLS visibility, which matters since sessions/reservations RLS
-- normally only lets a user see their own rows anyway, but this makes the guarantee
-- independent of that policy ever changing.
create or replace function public.enforce_daily_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user        uuid;
  v_date        date;
  v_new_minutes numeric;
  v_count       int;
  v_minutes     numeric;
begin
  if tg_table_name = 'sessions' then
    -- Reservation check-ins were already counted against the quota when the
    -- reservation itself was created, so only count fresh walk-ins here.
    if new.source <> 'walkin' then
      return new;
    end if;
    v_user := new.owner_id;
    v_date := new.checked_in_at::date;
    v_new_minutes := 120;
  else
    v_user := new.user_id;
    v_date := new.reservation_date;
    v_new_minutes := extract(epoch from (new.end_time - new.start_time)) / 60;
  end if;

  select count(*), coalesce(sum(minutes), 0)
  into v_count, v_minutes
  from (
    select extract(epoch from (least(s.expires_at, s.checked_in_at + interval '2 hours') - s.checked_in_at)) / 60 as minutes
    from public.sessions s
    where s.owner_id = v_user
      and s.source = 'walkin'
      and s.checked_in_at::date = v_date
    union all
    select extract(epoch from (r.end_time - r.start_time)) / 60
    from public.reservations r
    where r.user_id = v_user
      and r.reservation_date = v_date
      and r.status not in ('cancelled', 'no_show')
  ) t;

  if v_count >= 2 then
    raise exception 'Daily quota exceeded: max 2 sessions per day';
  end if;
  if v_minutes + v_new_minutes > 240 then
    raise exception 'Daily quota exceeded: max 4 hours per day';
  end if;

  return new;
end;
$$;

create trigger sessions_quota
  before insert on public.sessions
  for each row
  execute function public.enforce_daily_quota();

create trigger reservations_quota
  before insert on public.reservations
  for each row
  execute function public.enforce_daily_quota();
