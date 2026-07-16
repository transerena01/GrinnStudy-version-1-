-- Step 6 (join request flow) needs two write paths that can't be plain client
-- inserts/updates against the base tables:
--
-- 1. Creating a request requires `session_id` (the room's current active session),
--    but `sessions` RLS deliberately hides that table from non-occupants — a
--    requester, by definition, isn't one. request_to_join() resolves the active
--    session server-side so the client never needs to see it.
-- 2. Approving a request must also add the requester to `occupancy` (so they become
--    a recognized occupant per the anonymity model), but `occupancy` intentionally
--    has no client insert policy at all (see its migration) — only trusted
--    server-side paths may add occupants. respond_to_join_request() is that path.
--
-- Both are SECURITY DEFINER, so they bypass RLS internally, but each does its own
-- explicit authorization check before writing anything — the bypass is not a
-- shortcut around the rules, it's what lets a narrow, deliberately-checked path
-- exist at all.

create or replace function public.request_to_join(p_room_id text)
returns public.join_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_id uuid;
  v_row public.join_requests;
begin
  select id into v_session_id
  from public.sessions
  where room_id = p_room_id and status = 'active';

  if v_session_id is null then
    raise exception 'Room is not currently occupied';
  end if;

  if public.is_occupant(v_session_id) then
    raise exception 'You are already in this room';
  end if;

  insert into public.join_requests (room_id, session_id, requester_id)
  values (p_room_id, v_session_id, auth.uid())
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.request_to_join(text) to authenticated;

create or replace function public.respond_to_join_request(p_request_id uuid, p_approve boolean)
returns public.join_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.join_requests;
begin
  select * into v_row from public.join_requests where id = p_request_id;

  if v_row is null then
    raise exception 'Request not found';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'This request has already been resolved';
  end if;
  if not public.is_occupant(v_row.session_id) then
    raise exception 'Only occupants of this room can respond to join requests';
  end if;

  update public.join_requests
  set status = case when p_approve then 'approved' else 'denied' end,
      responded_at = now(),
      responded_by = auth.uid()
  where id = p_request_id
  returning * into v_row;

  if p_approve then
    insert into public.occupancy (session_id, user_id)
    values (v_row.session_id, v_row.requester_id)
    on conflict (session_id, user_id) do nothing;
  end if;

  return v_row;
end;
$$;

grant execute on function public.respond_to_join_request(uuid, boolean) to authenticated;
