-- The public, everyone-sees-this view of room state. It deliberately selects only
-- room_id, capacity, derived state, headcount, and timing — never owner_id, user_id,
-- reservation party_size, or anything else identity-bearing. This is the second,
-- independent enforcement of "headcount is public, identity is not": even if a future
-- change loosened RLS on sessions/occupancy by mistake, this view has nothing to leak
-- because the columns simply aren't selected.
--
-- Ownership note: this view runs with the privileges of the role that created it
-- (the migration/owner role), not the querying user's — Postgres views do not apply
-- the underlying tables' RLS policies to the view definition itself unless the view is
-- explicitly marked security_invoker. That's exactly what we want here: it lets the
-- view read across all sessions/reservations/class_schedule rows to compute state,
-- while the grant below still restricts who may query the view at all.
create view public.room_status as
with current_class as (
  select cs.room_id
  from public.class_schedule cs
  where cs.day_of_week = extract(isodow from now())::smallint
    and now()::time between cs.start_time and cs.end_time
),
active_session as (
  select s.room_id, s.headcount, s.expires_at
  from public.sessions s
  where s.status = 'active'
),
next_reservation as (
  select distinct on (res.room_id)
    res.room_id,
    (res.reservation_date + res.start_time) as starts_at
  from public.reservations res
  where res.status = 'upcoming'
  order by res.room_id, (res.reservation_date + res.start_time) asc
)
select
  r.id as room_id,
  r.capacity,
  case
    when cc.room_id is not null then 'black'
    when acs.room_id is not null then 'red'
    when nr.room_id is not null then 'yellow'
    else 'green'
  end as state,
  acs.headcount,
  acs.expires_at as session_expires_at,
  coalesce(acs.expires_at, nr.starts_at, public.next_blocking_event(r.id, now())) as next_blocking_event_at
from public.rooms r
left join current_class cc on cc.room_id = r.id
left join active_session acs on acs.room_id = r.id
left join next_reservation nr on nr.room_id = r.id;

grant select on public.room_status to authenticated;
