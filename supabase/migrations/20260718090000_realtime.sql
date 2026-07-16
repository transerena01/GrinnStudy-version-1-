-- Step 8: Realtime. Supabase Realtime's postgres_changes feature respects RLS — a
-- client only receives change events for rows it could SELECT. That's exactly right
-- for `join_requests` (a requester can already see their own row; an occupant can
-- already see requests against their session — nothing more to do there, just turn
-- realtime on for that table below).
--
-- It's the wrong shape for room colors, though: `sessions` and `reservations` RLS
-- restricts each row to its owner/occupants, but EVERY client needs to know when ANY
-- room's color changes, the same "headcount is public, identity isn't" split that
-- room_status (a view) already solves for plain reads. Realtime can't subscribe to a
-- view directly (no replication identity), so `room_live_state` is a small table that
-- mirrors room_status's public columns only, kept in sync by triggers + the cron
-- sweep, with RLS open to any authenticated user — safe, because it's a strict subset
-- of what room_status already exposes to everyone.
create table public.room_live_state (
  room_id text primary key references public.rooms (id),
  state text not null,
  capacity smallint not null,
  headcount integer,
  session_expires_at timestamptz,
  next_blocking_event_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.room_live_state enable row level security;

create policy room_live_state_select on public.room_live_state
  for select
  using (auth.role() = 'authenticated');

-- Full refresh rather than incremental per-row sync: only 60 rooms, so re-deriving
-- everything from room_status on every call is cheap and, more importantly,
-- correct-by-construction — it can never drift from the logic room_status already
-- defines, because it IS that logic.
create or replace function public.refresh_room_live_state()
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.room_live_state (room_id, state, capacity, headcount, session_expires_at, next_blocking_event_at, updated_at)
  select room_id, state, capacity, headcount, session_expires_at, next_blocking_event_at, now()
  from public.room_status
  on conflict (room_id) do update set
    state = excluded.state,
    capacity = excluded.capacity,
    headcount = excluded.headcount,
    session_expires_at = excluded.session_expires_at,
    next_blocking_event_at = excluded.next_blocking_event_at,
    updated_at = now();
$$;

-- Statement-level (not row-level) triggers: the refresh recomputes every room in one
-- pass regardless of how many rows a single statement touched, so there's no benefit
-- to firing once per row — only once per statement.
create or replace function public.trigger_refresh_room_live_state()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_room_live_state();
  return null;
end;
$$;

create trigger sessions_refresh_live_state
  after insert or update or delete on public.sessions
  for each statement
  execute function public.trigger_refresh_room_live_state();

create trigger reservations_refresh_live_state
  after insert or update or delete on public.reservations
  for each statement
  execute function public.trigger_refresh_room_live_state();

-- Row writes cover every user-driven or cron-driven state change, but a few
-- transitions have no associated write at all — most notably a class starting or
-- ending (BLACK), which is purely a function of the clock. This 5th cron job is the
-- safety net that catches those on the same 1-minute cadence as the other jobs.
select cron.schedule('refresh-room-live-state', '* * * * *', $$select public.refresh_room_live_state();$$);

-- Populate the cache immediately so it's correct before the first cron tick or write.
select public.refresh_room_live_state();

-- Turn on Realtime for the two tables clients actually need live updates from.
-- Idempotent, since ALTER PUBLICATION ... ADD TABLE errors if run twice.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_live_state'
  ) then
    alter publication supabase_realtime add table public.room_live_state;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'join_requests'
  ) then
    alter publication supabase_realtime add table public.join_requests;
  end if;
end $$;
