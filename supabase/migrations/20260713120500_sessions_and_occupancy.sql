-- A session is an active RED occupancy of a room, created either by a walk-in check-in
-- or by a reservation-holder checking in. Exactly one active session per room at a time.
create table public.sessions (
  id             uuid primary key default gen_random_uuid(),
  room_id        text not null references public.rooms (id),
  owner_id       uuid not null references public.profiles (id),
  source         text not null check (source in ('walkin', 'reservation')),
  reservation_id uuid references public.reservations (id),
  headcount      integer not null default 1 check (headcount >= 1),
  checked_in_at  timestamptz not null default now(),
  expires_at     timestamptz not null,
  ended_at       timestamptz,
  status         text not null default 'active' check (status in ('active', 'ended')),
  created_at     timestamptz not null default now()
);

create unique index one_active_session_per_room on public.sessions (room_id) where status = 'active';

-- occupancy is the set of individually-known people in a session: the owner (added
-- automatically below) plus anyone whose join request was later approved. This is
-- deliberately separate from sessions.headcount — headcount is a self-reported number
-- the owner can edit freely and may legitimately exceed the number of known occupants
-- (e.g. friends who never touched the app). See SCHEMA.md for the full rationale.
create table public.occupancy (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id    uuid not null references public.profiles (id),
  joined_at  timestamptz not null default now(),
  unique (session_id, user_id)
);

-- Earliest class or reservation that will block a room after a given instant. Only
-- looks at "today" for classes (the schedule is weekly-recurring and rooms are always
-- checked against the current day) — a known simplification, fine since sessions never
-- last more than 2 hours so same-day lookahead is always sufficient.
create or replace function public.next_blocking_event(p_room_id text, p_from timestamptz)
returns timestamptz
language sql
stable
set search_path = public
as $$
  select min(event_start) from (
    select (p_from::date + cs.start_time) as event_start
    from public.class_schedule cs
    where cs.room_id = p_room_id
      and cs.day_of_week = extract(isodow from p_from)::smallint
      and (p_from::date + cs.start_time) > p_from
    union all
    select (res.reservation_date + res.start_time)
    from public.reservations res
    where res.room_id = p_room_id
      and res.status = 'upcoming'
      and (res.reservation_date + res.start_time) > p_from
  ) events;
$$;

-- Truncate the 2-hour walk-in timer at the next blocking event, right at check-in, so
-- the user is warned immediately rather than evicted by surprise later. A later cron
-- job re-applies this logic periodically to catch reservations made after check-in.
create or replace function public.set_session_expiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_natural  timestamptz := new.checked_in_at + interval '2 hours';
  v_blocking timestamptz := public.next_blocking_event(new.room_id, new.checked_in_at);
begin
  new.expires_at := least(v_natural, coalesce(v_blocking, v_natural));
  return new;
end;
$$;

create trigger sessions_set_expiry
  before insert on public.sessions
  for each row
  execute function public.set_session_expiry();

-- The person who checks in is automatically the first known occupant.
create or replace function public.add_owner_as_occupant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.occupancy (session_id, user_id) values (new.id, new.owner_id);
  return new;
end;
$$;

create trigger sessions_add_owner_occupant
  after insert on public.sessions
  for each row
  execute function public.add_owner_as_occupant();

alter table public.sessions enable row level security;
alter table public.occupancy enable row level security;

-- A session's raw row (owner_id, reservation_id, etc.) is visible only to its owner and
-- occupants. Everyone else learns a room is RED, and its headcount, only through the
-- public room_status view (created in a later migration) — never through this table.
create policy sessions_select on public.sessions
  for select
  using (
    auth.uid() = owner_id
    or exists (
      select 1 from public.occupancy o
      where o.session_id = sessions.id and o.user_id = auth.uid()
    )
  );

create policy sessions_insert on public.sessions
  for insert
  with check (auth.uid() = owner_id);

-- The owner may update the row (satisfies "owner can edit headcount at any time"), but
-- the column-level grant below is what actually restricts them to headcount only —
-- status/expires_at/ended_at are exclusively managed by cron jobs (a later step) via
-- the service role, which bypasses RLS and these grants entirely.
create policy sessions_owner_update on public.sessions
  for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

revoke update on public.sessions from authenticated;
grant update (headcount) on public.sessions to authenticated;

-- Occupancy rows (who's individually known to be in a room) are visible only to fellow
-- occupants of that same session — this is the core anonymity mechanism.
create policy occupancy_select on public.occupancy
  for select
  using (
    exists (
      select 1 from public.occupancy me
      where me.session_id = occupancy.session_id and me.user_id = auth.uid()
    )
  );

-- No client-facing insert policy: rows are only created via the sessions_add_owner_occupant
-- trigger above and, in a later step, a security-definer "approve join request" RPC.
-- Keeping inserts server-controlled avoids needing to reason about a client-writable
-- path into something this security-sensitive.
create policy occupancy_leave on public.occupancy
  for delete
  using (auth.uid() = user_id);
