-- Gap found while building Step 7: nothing let a reservation holder actually check
-- into their reservation ("YELLOW until the reserver checks in, which flips it RED
-- and starts the 2h timer" — spec's Core Domain Rules). Every check-in built so far
-- was a fresh walk-in. Without this, the no-show cron job (also Step 7) would be
-- pointless: every reservation would always time out, since checking in was never
-- possible. This closes that gap the same way check-in and reservations already
-- work: one narrow RPC, reusing all the existing triggers/constraints.
create or replace function public.check_in_reservation(p_reservation_id uuid)
returns public.sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res public.reservations;
  v_session public.sessions;
begin
  select * into v_res from public.reservations where id = p_reservation_id;

  if v_res is null then
    raise exception 'Reservation not found';
  end if;
  if v_res.user_id <> auth.uid() then
    raise exception 'This is not your reservation';
  end if;
  if v_res.status <> 'upcoming' then
    raise exception 'This reservation is no longer upcoming';
  end if;
  if v_res.reservation_date <> current_date then
    raise exception 'This reservation is not for today';
  end if;

  -- Existing triggers still apply here exactly as for a walk-in: expiry gets
  -- truncated to the next blocking event, quota is checked (and skipped, since
  -- source <> 'walkin' — this reservation already consumed its quota slot when it
  -- was created), and the owner is auto-added to occupancy.
  insert into public.sessions (room_id, owner_id, source, reservation_id)
  values (v_res.room_id, auth.uid(), 'reservation', v_res.id)
  returning * into v_session;

  update public.reservations set status = 'checked_in' where id = v_res.id;

  return v_session;
end;
$$;

grant execute on function public.check_in_reservation(uuid) to authenticated;
