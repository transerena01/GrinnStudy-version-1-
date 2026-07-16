-- Study rooms. Placeholder building model: 3 floors x (North/South wing) x ~10 rooms.
-- Room id follows the {floor}{wing}{number} convention, e.g. '1N01', '3S07' — this id
-- is the stable key that src/data/floorplan.json will reference for SVG coordinates,
-- so it must never change once rooms exist.
create table public.rooms (
  id          text primary key,
  floor       smallint not null check (floor in (1, 2, 3)),
  wing        text not null check (wing in ('N', 'S')),
  room_number smallint not null check (room_number between 1 and 99),
  capacity    smallint not null check (capacity in (2, 4, 6, 8)),
  created_at  timestamptz not null default now(),
  unique (floor, wing, room_number)
);

alter table public.rooms enable row level security;

create policy rooms_select on public.rooms
  for select
  using (auth.role() = 'authenticated');
