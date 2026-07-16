-- Bug found during Step 1 verification: any RLS policy whose USING clause subqueries
-- `occupancy` (occupancy_select itself, plus sessions_select, join_requests_select,
-- join_requests_respond, and profiles_select) causes Postgres to re-evaluate
-- occupancy's own RLS policy for that subquery, which subqueries occupancy again, and
-- so on -> "infinite recursion detected in policy for relation occupancy".
--
-- Fix: route all occupancy membership checks through SECURITY DEFINER helper
-- functions. A security-definer function owned by the table owner runs with the
-- owner's privileges, which bypasses RLS on the tables it queries (since RLS never
-- applies to a table's owner unless FORCE ROW LEVEL SECURITY is set, which we don't
-- use) — so the membership check inside the function does one direct, non-recursive
-- read of occupancy, and the calling policy never triggers occupancy's RLS a second
-- time.

create or replace function public.is_occupant(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.occupancy
    where session_id = p_session_id and user_id = auth.uid()
  );
$$;

create or replace function public.shares_session_with(p_other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.occupancy me
    join public.occupancy them on them.session_id = me.session_id
    where me.user_id = auth.uid() and them.user_id = p_other_user_id
  );
$$;

drop policy occupancy_select on public.occupancy;
create policy occupancy_select on public.occupancy
  for select
  using (public.is_occupant(occupancy.session_id));

drop policy sessions_select on public.sessions;
create policy sessions_select on public.sessions
  for select
  using (
    auth.uid() = owner_id
    or public.is_occupant(sessions.id)
  );

drop policy join_requests_select on public.join_requests;
create policy join_requests_select on public.join_requests
  for select
  using (
    auth.uid() = requester_id
    or public.is_occupant(join_requests.session_id)
  );

drop policy join_requests_respond on public.join_requests;
create policy join_requests_respond on public.join_requests
  for update
  using (
    status = 'pending'
    and public.is_occupant(join_requests.session_id)
  )
  with check (status in ('approved', 'denied'));

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select
  using (
    auth.uid() = id
    or public.shares_session_with(profiles.id)
    or exists (
      select 1 from public.join_requests jr
      where jr.requester_id = profiles.id
        and public.is_occupant(jr.session_id)
    )
  );
