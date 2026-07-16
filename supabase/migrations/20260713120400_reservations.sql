-- Advance bookings. This is the source of YELLOW state. A reservation stays 'upcoming'
-- until the reserver checks in (a later step flips it to 'checked_in' and creates a
-- sessions row), or it's released after a no-show grace period (a cron job, later
-- build step) or cancelled by the user.
create table public.reservations (
  id               uuid primary key default gen_random_uuid(),
  room_id          text not null references public.rooms (id),
  user_id          uuid not null references public.profiles (id),
  reservation_date date not null,
  start_time       time not null,
  end_time         time not null,
  party_size       smallint not null check (party_size > 0),
  status           text not null default 'upcoming'
                     check (status in ('upcoming', 'checked_in', 'completed', 'no_show', 'cancelled')),
  created_at       timestamptz not null default now(),
  check (end_time > start_time and end_time - start_time <= interval '2 hours'),
  -- No double-booking: overlapping active (upcoming/checked_in) reservations on the
  -- same room are rejected outright, rather than relying on the booking UI alone to
  -- only offer open slots.
  exclude using gist (
    room_id with =,
    tsrange(reservation_date + start_time, reservation_date + end_time) with &&
  ) where (status in ('upcoming', 'checked_in'))
);

alter table public.reservations enable row level security;

-- Backstops "the dropdown only offers slots that don't collide with a class" at the DB
-- layer, so a bug or a direct API call can't create a reservation over a class either.
create or replace function public.reject_reservation_over_class()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.class_schedule cs
    where cs.room_id = new.room_id
      and cs.day_of_week = extract(isodow from new.reservation_date)::smallint
      and tsrange(new.reservation_date + cs.start_time, new.reservation_date + cs.end_time)
          && tsrange(new.reservation_date + new.start_time, new.reservation_date + new.end_time)
  ) then
    raise exception 'Requested slot overlaps a scheduled class';
  end if;
  return new;
end;
$$;

create trigger reservations_no_class_overlap
  before insert or update on public.reservations
  for each row
  execute function public.reject_reservation_over_class();

-- Reservations are private to the reserver. Other users learn "this room is reserved
-- later" only via the public room_status view (created in a later migration), never by
-- reading this table directly — so who reserved it and their party size stay private.
create policy reservations_select_own on public.reservations
  for select
  using (auth.uid() = user_id);

create policy reservations_insert on public.reservations
  for insert
  with check (auth.uid() = user_id);

create policy reservations_cancel on public.reservations
  for update
  using (auth.uid() = user_id and status = 'upcoming')
  with check (status = 'cancelled');
