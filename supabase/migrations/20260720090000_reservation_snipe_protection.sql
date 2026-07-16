-- Bug report follow-up: the reservation dropdown was correctly excluding overlapping
-- reservations/classes all along (see the timezone fix in this same changeset for why
-- it *looked* broken). But auditing the flow surfaced a real gap: a reservation can
-- still truncate an ACTIVE walk-in session on submit (by design — "a reservation
-- always beats a walk-in", Step 5) with NO minimum notice. Someone sitting in a room
-- right now could be evicted by a reservation made moments earlier for "right now."
--
-- This does not remove the override — reservations still beat walk-ins, and the
-- existing truncate-conflicting-sessions cron (Step 7) still applies it. It just
-- requires the eviction to be at least 30 minutes out at the moment the reservation
-- is MADE, so whoever's in the room is guaranteed some warning before they're cut off.
create or replace function public.reject_reservation_sniping_active_session()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.sessions%rowtype;
  v_new_start timestamptz;
begin
  v_new_start := new.reservation_date + new.start_time;

  -- Only an active session whose CURRENT expiry the new reservation would actually
  -- pull earlier is relevant — one that already ends before this reservation starts
  -- isn't being truncated by it at all.
  select s.* into v_session
  from public.sessions s
  where s.room_id = new.room_id
    and s.status = 'active'
    and s.expires_at > v_new_start
  limit 1;

  if v_session.id is null then
    return new;
  end if;

  if v_new_start - now() < interval '30 minutes' then
    raise exception 'This room is currently occupied until % — book from then or choose another room.',
      to_char(v_session.expires_at, 'FMHH12:MI AM');
  end if;

  return new;
end;
$$;

create trigger reservations_no_sniping_active_session
  before insert or update on public.reservations
  for each row
  execute function public.reject_reservation_sniping_active_session();
