-- Recurring weekly class schedule. This is the source of BLACK (highest-priority,
-- unbookable) state. Real timetables aren't available yet — see LIMITATIONS.md.
create table public.class_schedule (
  id          uuid primary key default gen_random_uuid(),
  room_id     text not null references public.rooms (id),
  day_of_week smallint not null check (day_of_week between 1 and 5), -- ISO: 1=Mon .. 5=Fri
  course_name text not null,
  start_time  time not null,
  end_time    time not null,
  created_at  timestamptz not null default now(),
  check (end_time > start_time),
  -- No two classes may overlap in the same room on the same weekday.
  exclude using gist (
    room_id with =,
    day_of_week with =,
    tsrange(date '2000-01-01' + start_time, date '2000-01-01' + end_time) with &&
  )
);

alter table public.class_schedule enable row level security;

create policy class_schedule_select on public.class_schedule
  for select
  using (auth.role() = 'authenticated');
