-- Step 5 (reservation calendar) needs to compute, client-side, which time slots are
-- still open for a room on a given date — excluding both class blocks and OTHER
-- users' existing reservations. But `reservations` RLS (reservations_select_own)
-- deliberately only lets a user see their own rows, so a client-side query can't see
-- other people's reservation time ranges to exclude them.
--
-- Same pattern as next_blocking_event(): a narrow, security-definer function that
-- returns only the non-identifying time ranges (no user_id, no party_size) a room is
-- blocked for on a date. It bypasses RLS internally (the function runs as its owner),
-- but the interface it exposes can't leak who reserved what.
create or replace function public.room_blocked_ranges(p_room_id text, p_date date)
returns table (start_time time, end_time time)
language sql
stable
security definer
set search_path = public
as $$
  select cs.start_time, cs.end_time
  from public.class_schedule cs
  where cs.room_id = p_room_id
    and cs.day_of_week = extract(isodow from p_date)::smallint
  union all
  select r.start_time, r.end_time
  from public.reservations r
  where r.room_id = p_room_id
    and r.reservation_date = p_date
    and r.status in ('upcoming', 'checked_in');
$$;

grant execute on function public.room_blocked_ranges(text, date) to authenticated;
