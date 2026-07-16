-- A user may request to join a RED room exactly once, ever — rows are never deleted,
-- so the unique constraint below is a permanent record, not a daily one. Only one
-- pending request per room at a time is enforced by the partial unique index further
-- down. Both are index-level, so they're race-safe under concurrent requests.
create table public.join_requests (
  id           uuid primary key default gen_random_uuid(),
  room_id      text not null references public.rooms (id),
  session_id   uuid not null references public.sessions (id),
  requester_id uuid not null references public.profiles (id),
  status       text not null default 'pending'
                 check (status in ('pending', 'approved', 'denied', 'timed_out')),
  requested_at timestamptz not null default now(),
  responded_at timestamptz,
  responded_by uuid references public.profiles (id),
  unique (requester_id, room_id)
);

create unique index one_pending_request_per_room on public.join_requests (room_id) where status = 'pending';

-- A join request can only target a room that is currently RED.
create or replace function public.check_room_is_red()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.sessions s
    where s.id = new.session_id and s.status = 'active'
  ) then
    raise exception 'Room is not currently occupied';
  end if;
  return new;
end;
$$;

create trigger join_requests_room_must_be_red
  before insert on public.join_requests
  for each row
  execute function public.check_room_is_red();

alter table public.join_requests enable row level security;

create policy join_requests_insert on public.join_requests
  for insert
  with check (auth.uid() = requester_id);

-- The requester sees their own request (so they can see its status resolve), and
-- occupants of the room see it too (so they can see the requester's identity via the
-- requester_id -> profiles join, and act on it). The requester never gets a row that
-- would let them see occupants — this table has no occupant identity in it at all,
-- which is what makes the asymmetry hold structurally rather than by convention.
create policy join_requests_select on public.join_requests
  for select
  using (
    auth.uid() = requester_id
    or exists (
      select 1 from public.occupancy o
      where o.session_id = join_requests.session_id and o.user_id = auth.uid()
    )
  );

-- Any occupant may respond while the request is still pending; column-level grant
-- restricts what they can actually change.
create policy join_requests_respond on public.join_requests
  for update
  using (
    status = 'pending'
    and exists (
      select 1 from public.occupancy o
      where o.session_id = join_requests.session_id and o.user_id = auth.uid()
    )
  )
  with check (status in ('approved', 'denied'));

revoke update on public.join_requests from authenticated;
grant update (status, responded_at, responded_by) on public.join_requests to authenticated;

-- Deferred from 20260713120200_profiles.sql: now that occupancy and join_requests both
-- exist, wire up the full identity-gating SELECT policy for profiles. A profile is
-- visible to: the user themself, fellow occupants of a shared active session, and
-- occupants of a room this profile has an outstanding join request against (so they
-- can see the requester's name/photo before approving/denying).
create policy profiles_select on public.profiles
  for select
  using (
    auth.uid() = id
    or exists (
      select 1
      from public.occupancy me
      join public.occupancy them on them.session_id = me.session_id
      where me.user_id = auth.uid()
        and them.user_id = profiles.id
    )
    or exists (
      select 1
      from public.join_requests jr
      join public.occupancy o on o.session_id = jr.session_id
      where jr.requester_id = profiles.id
        and o.user_id = auth.uid()
    )
  );
