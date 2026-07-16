-- Step 7: the four server-side sweeps the spec calls out explicitly. Each is a plain
-- SQL function; pg_cron calls them on a schedule as the postgres role, so they don't
-- need RLS bypassing tricks — they ARE the trusted maintenance path, same spirit as
-- the SECURITY DEFINER RPCs elsewhere, just triggered by the clock instead of a user
-- action. None of this depends on a browser being open.
create extension if not exists pg_cron;

-- 1. Expire sessions 2 hours after check-in (or sooner, per expires_at) -> GREEN.
-- Room state is derived from room_status, so ending the session is sufficient; there
-- is no separate "room" row to flip.
create or replace function public.expire_sessions()
returns void
language sql
security definer
set search_path = public
as $$
  update public.sessions
  set status = 'ended', ended_at = now()
  where status = 'active' and expires_at <= now();
$$;

-- 2. Auto-deny join requests at the 2-minute mark. The UI already treats a pending
-- request past its window as expired for display, but this is what makes that real:
-- the row itself flips so a stale 'pending' can never be approved late.
create or replace function public.expire_join_requests()
returns void
language sql
security definer
set search_path = public
as $$
  update public.join_requests
  set status = 'timed_out', responded_at = now()
  where status = 'pending' and requested_at <= now() - interval '2 minutes';
$$;

-- 3. Truncate active walk-in sessions when a new reservation (created after check-in)
-- now collides with them. Re-runs the same next_blocking_event() logic used at
-- check-in time against the room's current class_schedule/reservations state; LEAST()
-- means this can only ever shrink expires_at, never extend it.
create or replace function public.truncate_conflicting_sessions()
returns void
language sql
security definer
set search_path = public
as $$
  update public.sessions s
  set expires_at = least(s.expires_at, coalesce(public.next_blocking_event(s.room_id, s.checked_in_at), s.expires_at))
  where s.status = 'active';
$$;

-- 4. Release YELLOW reservations 15 minutes after their start time if nobody checked
-- in -> back to GREEN (room_status only treats 'upcoming'/'checked_in' as blocking).
create or replace function public.release_noshow_reservations()
returns void
language sql
security definer
set search_path = public
as $$
  update public.reservations
  set status = 'no_show'
  where status = 'upcoming'
    and (reservation_date + start_time) <= now() - interval '15 minutes';
$$;

select cron.schedule('expire-sessions', '* * * * *', $$select public.expire_sessions();$$);
select cron.schedule('expire-join-requests', '* * * * *', $$select public.expire_join_requests();$$);
select cron.schedule('truncate-conflicting-sessions', '* * * * *', $$select public.truncate_conflicting_sessions();$$);
select cron.schedule('release-noshow-reservations', '* * * * *', $$select public.release_noshow_reservations();$$);
