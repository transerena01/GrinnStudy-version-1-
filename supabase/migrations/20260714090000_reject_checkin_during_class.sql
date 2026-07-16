-- Gap found while building check-in (Step 4): BLACK rooms ("class in session... cannot
-- be booked or claimed over") were never actually blocked at the database layer for
-- walk-in check-ins. reject_reservation_over_class (see reservations migration)
-- covers advance bookings, but nothing stopped a direct insert into `sessions` for a
-- room mid-class — next_blocking_event() only looks at events strictly in the future,
-- so a class already in progress doesn't get caught by the expiry-truncation trigger
-- either. This closes that gap the same way: reject at insert time, not just in the UI.
create or replace function public.reject_checkin_during_class()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.class_schedule cs
    where cs.room_id = new.room_id
      and cs.day_of_week = extract(isodow from new.checked_in_at)::smallint
      and new.checked_in_at::time between cs.start_time and cs.end_time
  ) then
    raise exception 'Room is currently in class and cannot be checked into';
  end if;
  return new;
end;
$$;

create trigger sessions_no_checkin_during_class
  before insert on public.sessions
  for each row
  execute function public.reject_checkin_during_class();
