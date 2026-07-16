-- Placeholder demo data: 60 rooms, a plausible weekday class schedule, a handful of
-- active sessions and reservations, so the map isn't all-green on first load.
-- All timestamps/dates are computed relative to now(), so this looks fresh no matter
-- when it's (re)applied. See LIMITATIONS.md — none of this is real.

-- ---------------------------------------------------------------------------
-- Rooms: 3 floors x (North, South) wing x 10 rooms = 60 rooms.
-- Capacity cycles through 2/4/6/8 by room number.
-- ---------------------------------------------------------------------------
insert into public.rooms (id, floor, wing, room_number, capacity)
select
  f::text || w || lpad(n::text, 2, '0'),
  f,
  w,
  n,
  (array[2, 4, 6, 8])[((n - 1) % 4) + 1]
from generate_series(1, 3) as f, unnest(array['N', 'S']) as w, generate_series(1, 10) as n;

-- ---------------------------------------------------------------------------
-- Fake demo accounts. These are real auth.users rows (so RLS/quota checks can be
-- exercised by impersonating them), created directly via SQL rather than a real
-- signup flow. They can't receive real magic links — that's fine, they only exist
-- as demo occupants/reservers/requesters, nobody needs to log in as them. Creating
-- them via auth.users (rather than a separate fake-profile table) means the
-- handle_new_user trigger produces their public.profiles rows automatically, and
-- every FK in this seed file points at a real, valid user.
-- ---------------------------------------------------------------------------
do $$
declare
  v_user text[];
  v_uid  uuid;
begin
  foreach v_user slice 1 in array array[
    ['Ada Lovelace', 'ada.lovelace@grinnell.edu'],
    ['Grace Hopper', 'grace.hopper@grinnell.edu'],
    ['Rosalind Franklin', 'rosalind.franklin@grinnell.edu'],
    ['Marie Curie', 'marie.curie@grinnell.edu'],
    ['Katherine Johnson', 'katherine.johnson@grinnell.edu'],
    ['Chien-Shiung Wu', 'chien-shiung.wu@grinnell.edu'],
    ['Dorothy Hodgkin', 'dorothy.hodgkin@grinnell.edu'],
    ['Barbara McClintock', 'barbara.mcclintock@grinnell.edu'],
    ['Rita Levi-Montalcini', 'rita.levi-montalcini@grinnell.edu'],
    ['Jane Goodall', 'jane.goodall@grinnell.edu'],
    ['Niels Bohr', 'niels.bohr@grinnell.edu'],
    ['Linus Pauling', 'linus.pauling@grinnell.edu'],
    ['Albert Einstein', 'albert.einstein@grinnell.edu'],
    ['Enrico Fermi', 'enrico.fermi@grinnell.edu'],
    ['Richard Feynman', 'richard.feynman@grinnell.edu'],
    ['Werner Heisenberg', 'werner.heisenberg@grinnell.edu'],
    ['Erwin Schrodinger', 'erwin.schrodinger@grinnell.edu'],
    ['Max Planck', 'max.planck@grinnell.edu'],
    ['Alan Turing', 'alan.turing@grinnell.edu'],
    ['John von Neumann', 'john.vonneumann@grinnell.edu'],
    ['Emmy Noether', 'emmy.noether@grinnell.edu'],
    ['Srinivasa Ramanujan', 'srinivasa.ramanujan@grinnell.edu'],
    ['Hedy Lamarr', 'hedy.lamarr@grinnell.edu'],
    ['Mae Jemison', 'mae.jemison@grinnell.edu'],
    ['Sally Ride', 'sally.ride@grinnell.edu']
  ]
  loop
    v_uid := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
      v_user[2], 'seeded-demo-account-not-a-real-login',
      now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb,
      jsonb_build_object('full_name', v_user[1], 'avatar_url', 'https://i.pravatar.cc/150?u=' || v_user[2]),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (
      user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
    ) values (
      v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_user[2]),
      'email', v_uid::text, now(), now(), now()
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Class schedule (BLACK). Deterministic, non-overlapping assignment across the first
-- 18 rooms (by id order) so the EXCLUDE constraint is satisfied by construction on
-- every re-seed, not by luck. Monday + Wednesday classes for 18 rooms, a Friday
-- third class for 8 of them.
-- ---------------------------------------------------------------------------
with ranked_rooms as (
  select id, row_number() over (order by id) as rn from public.rooms
),
slots (slot_no, start_time, end_time) as (
  values
    (1, '08:00'::time, '09:15'::time),
    (2, '09:30'::time, '10:45'::time),
    (3, '11:00'::time, '12:15'::time),
    (4, '13:00'::time, '14:15'::time),
    (5, '14:30'::time, '15:45'::time)
),
courses (course_no, course_name) as (
  values
    (1, 'Intro to Sociology'), (2, 'Linear Algebra'), (3, 'Intro to Psych Research'),
    (4, 'American Political Thought'), (5, 'Organic Chemistry Lab'), (6, 'Intro to Computer Science'),
    (7, 'Multivariable Calculus'), (8, 'World History Since 1800'), (9, 'Intro to Statistics'),
    (10, 'Cognitive Science Seminar'), (11, 'Intro to Philosophy'), (12, 'Environmental Policy'),
    (13, 'Spanish Conversation'), (14, 'Music Theory I'), (15, 'Studio Art: Drawing')
)
insert into public.class_schedule (room_id, day_of_week, course_name, start_time, end_time)
select rr.id, 1, c.course_name, s.start_time, s.end_time
from ranked_rooms rr
join slots s on s.slot_no = ((rr.rn - 1) % 5) + 1
join courses c on c.course_no = ((rr.rn - 1) % 15) + 1
where rr.rn <= 18
union all
select rr.id, 3, c.course_name, s.start_time, s.end_time
from ranked_rooms rr
join slots s on s.slot_no = ((rr.rn + 1) % 5) + 1
join courses c on c.course_no = ((rr.rn + 2) % 15) + 1
where rr.rn <= 18
union all
select rr.id, 5, c.course_name, s.start_time, s.end_time
from ranked_rooms rr
join slots s on s.slot_no = ((rr.rn + 2) % 5) + 1
join courses c on c.course_no = ((rr.rn + 5) % 15) + 1
where rr.rn <= 8;

-- ---------------------------------------------------------------------------
-- Active sessions (RED). Placed in rooms ranked 19-28 (by id order) — deliberately
-- past the first 18 that have classes, so these never collide with class_schedule
-- regardless of what day/time this seed is applied. Check-in times are staggered so
-- some sessions are near expiry and some just started.
-- ---------------------------------------------------------------------------
with ranked_rooms as (
  select id, row_number() over (order by id) as rn from public.rooms
),
session_seed (rn, minutes_ago, headcount, owner_email) as (
  values
    (19, 15, 2, 'ada.lovelace@grinnell.edu'),
    (20, 30, 1, 'grace.hopper@grinnell.edu'),
    (21, 45, 4, 'rosalind.franklin@grinnell.edu'),
    (22, 60, 1, 'marie.curie@grinnell.edu'),
    (23, 75, 3, 'katherine.johnson@grinnell.edu'),
    (24, 90, 1, 'chien-shiung.wu@grinnell.edu'),
    (25, 20, 2, 'dorothy.hodgkin@grinnell.edu'),
    (26, 5, 1, 'barbara.mcclintock@grinnell.edu'),
    (27, 100, 6, 'rita.levi-montalcini@grinnell.edu'),
    (28, 40, 1, 'jane.goodall@grinnell.edu')
)
insert into public.sessions (room_id, owner_id, source, headcount, checked_in_at)
select rr.id, p.id, 'walkin', ss.headcount, now() - (ss.minutes_ago || ' minutes')::interval
from session_seed ss
join ranked_rooms rr on rr.rn = ss.rn
join public.profiles p on p.email = ss.owner_email;

-- A couple of sessions get a second, individually-known occupant (via an approved
-- join request in real use — inserted directly here for seeding) so the
-- occupant-identity RLS checks have something real to exercise.
insert into public.occupancy (session_id, user_id)
select s.id, req.id
from public.sessions s
join public.profiles owner on owner.id = s.owner_id
join public.profiles req on req.email = 'niels.bohr@grinnell.edu'
where owner.email = 'ada.lovelace@grinnell.edu'
union all
select s.id, req.id
from public.sessions s
join public.profiles owner on owner.id = s.owner_id
join public.profiles req on req.email = 'linus.pauling@grinnell.edu'
where owner.email = 'marie.curie@grinnell.edu';

-- ---------------------------------------------------------------------------
-- Reservations (YELLOW). Placed in rooms ranked 29-36 — disjoint from both the
-- class-schedule rooms and the active-session rooms. Dates are "tomorrow" and "the
-- day after" (rather than clock-relative "later today") so they're always in the
-- future and never risk wrapping past midnight regardless of when this is applied.
-- ---------------------------------------------------------------------------
with ranked_rooms as (
  select id, row_number() over (order by id) as rn from public.rooms
),
reservation_seed (rn, days_ahead, start_time, end_time, party_size, user_email) as (
  values
    (29, 1, '10:00'::time, '11:00'::time, 3, 'niels.bohr@grinnell.edu'),
    (30, 1, '13:00'::time, '14:30'::time, 2, 'linus.pauling@grinnell.edu'),
    (31, 1, '15:00'::time, '17:00'::time, 5, 'albert.einstein@grinnell.edu'),
    (32, 1, '09:00'::time, '09:45'::time, 2, 'enrico.fermi@grinnell.edu'),
    (33, 2, '11:00'::time, '12:00'::time, 4, 'richard.feynman@grinnell.edu'),
    (34, 2, '14:00'::time, '15:30'::time, 2, 'werner.heisenberg@grinnell.edu'),
    (35, 2, '16:00'::time, '18:00'::time, 6, 'erwin.schrodinger@grinnell.edu'),
    (36, 2, '08:30'::time, '09:30'::time, 2, 'max.planck@grinnell.edu')
)
insert into public.reservations (room_id, user_id, reservation_date, start_time, end_time, party_size)
select rr.id, p.id, current_date + rs.days_ahead, rs.start_time, rs.end_time, rs.party_size
from reservation_seed rs
join ranked_rooms rr on rr.rn = rs.rn
join public.profiles p on p.email = rs.user_email;

-- ---------------------------------------------------------------------------
-- Join requests: one pending (within its 2-minute window), one already resolved —
-- so Step 6 (join request flow) has real data to build against.
-- ---------------------------------------------------------------------------
insert into public.join_requests (room_id, session_id, requester_id, status, requested_at, responded_at, responded_by)
select s.room_id, s.id, req.id, 'pending', now() - interval '30 seconds', null, null
from public.sessions s
join public.profiles owner on owner.id = s.owner_id
join public.profiles req on req.email = 'chien-shiung.wu@grinnell.edu'
where owner.email = 'ada.lovelace@grinnell.edu'
union all
select s.room_id, s.id, req.id, 'denied', now() - interval '10 minutes', now() - interval '9 minutes', owner.id
from public.sessions s
join public.profiles owner on owner.id = s.owner_id
join public.profiles req on req.email = 'katherine.johnson@grinnell.edu'
where owner.email = 'grace.hopper@grinnell.edu';
