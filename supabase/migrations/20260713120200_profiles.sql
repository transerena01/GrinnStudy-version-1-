-- One profile row per auth.users row. This is where display identity (name, photo)
-- lives, since auth.users itself is not directly queryable from the client.
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null unique,
  full_name  text not null default '',
  photo_url  text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Restrict signup to @grinnell.edu addresses, enforced at the database layer so it
-- cannot be bypassed by calling the Auth API directly.
create or replace function public.enforce_grinnell_domain()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email !~* '@grinnell\.edu$' then
    raise exception 'Only @grinnell.edu addresses may sign up';
  end if;
  return new;
end;
$$;

create trigger enforce_grinnell_domain
  before insert on auth.users
  for each row
  execute function public.enforce_grinnell_domain();

-- Every new auth.users row (real signup or seeded demo account) automatically gets a
-- matching profiles row, so sessions/reservations/join_requests always have a valid
-- FK target without a separate manual insert step.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, photo_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- The identity-gating SELECT policy for profiles (visible to self, fellow occupants,
-- and occupants of a room you've requested to join) is created later, in
-- 20260713120800_join_requests.sql, once the occupancy and join_requests tables it
-- references actually exist. Until that migration runs, only profiles_update_self
-- below is active, plus the implicit "no policy = no access" default — so profiles are
-- simply inaccessible to other users in between, never over-exposed.
create policy profiles_update_self on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);
