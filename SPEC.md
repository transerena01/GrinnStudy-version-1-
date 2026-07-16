HSSC Study Room Finder — Build Specification
Context
Community-built (unofficial) web app for Grinnell College students to find, claim, and reserve study rooms in the HSSC building. Not affiliated with the college. Solo developer, no prior backend experience — explain backend decisions as you go and prefer clarity over cleverness.
Tech Stack (use exactly this)

Frontend: React 18 + TypeScript + Vite
Routing: React Router v6
Styling: Tailwind CSS
State/Data: TanStack Query (React Query) for server state
Backend: Supabase (Postgres, Auth, Realtime, Row Level Security, Edge Functions, pg_cron)
Map rendering: Hand-authored SVG, isometric 2.5D. No Three.js, no WebGL.
Dates: date-fns
Deploy target: Vercel (mobile-web first — this is used on phones while walking around a building)

Core Domain Rules (these are the product — do not deviate)
Room states, in priority order:

BLACK — Class in session. Highest priority. Cannot be booked or claimed over. Sourced from a class_schedule table.
RED — Occupied. Someone has checked in ("I'm here"). Session hard-expires 2 hours after check-in.
YELLOW — Reserved. A future booking exists for this room.
GREEN — Available. Free right now.

Critical: A reservation always beats a walk-in. A GREEN room is not necessarily free indefinitely. Every green room must display a countdown to its next blocking event (next class or next reservation): "Free for 47 min" vs "Free all afternoon." A walk-in claim is automatically truncated at the next blocking event. Never let a user start a session they'll be evicted from without warning.
Claiming (walk-in): Tap a GREEN room → check in → status flips to RED → 2-hour timer starts at check-in.
Reserving (advance): Calendar view → pick room, date, time slot from a dropdown of available slots only (class blocks and existing reservations are excluded from the dropdown). On booking, user enters expected party size. Room shows YELLOW until the reserver checks in, which flips it RED and starts the 2h timer.
Quotas: Max 2 sessions per user per calendar day, 2 hours each (4h/day ceiling). Enforce in the database, not the UI.
Occupancy & anonymity — this is the trust core of the app:

Any user can see a room's headcount only. Never the identities of occupants. Enforce this with Row Level Security in Postgres — not by omitting it from the React component. The API itself must be incapable of leaking occupant identity to a non-occupant.
The room owner (whoever checked in) can edit the live headcount at any time.

Join requests:

A user may request to join a RED room exactly once, ever, per room. Not once per day — once, permanently. Record it and enforce it.
Only one pending request per room at a time. Others attempting to request while one is pending get "Someone is already requesting — try again shortly."
On request: the occupants see the requester's name and photo; the requester still cannot see who is inside. Asymmetric by design.
2-minute timer. Any occupant may approve or deny. No response = auto-deny at timeout.
Approved → requester sees "Approved — head to Room 3315." Denied/timeout → "No access." Then it's over. No messaging, no retry, no chat. This app has zero communication features by design.

Building Model (placeholder data — real floor plans not yet available)

3 floors. Each floor split into a North wing and a South wing, visually separated.
~10 study rooms per wing per floor (~60 rooms total).
Room ID convention: {floor}{wing}{number} → 1N01, 3S07.
Each room has a capacity (vary them: 2, 4, 6, 8).
All room geometry lives in a single editable JSON file (src/data/floorplan.json) containing SVG coordinates per room. Structure it so I can replace the placeholder coordinates with real measured ones without touching component code. Add a code comment marking this as a known limitation to be fixed once the semester starts.

Map Requirements

Isometric 2.5D SVG. Rooms as parallelograms with slight extruded walls, subtle drop shadows, depth. It must not look like a flat blueprint.
One floor visible at a time, with a floor switcher (1 / 2 / 3). Do not render all three at once.
Zoomed out enough that a user can orient themselves relative to the wings and rooms.
Rooms are fill-colored by state. Tapping a room opens a detail sheet.
Colors must be distinguishable for colorblind users — pair color with an icon or pattern, never color alone.

Room Detail Sheet

Current state + countdown to next blocking event
Capacity and live headcount (headcount only — never names)
The full class schedule for that room for the day (e.g. "Intro to Sociology 8:00–8:30")
Action button, contextual to state: Check In (green) / Request to Join (red) / Reserve (any)
If the user has already used their one lifetime join request on this room, the button is disabled with an explanation.

Auth

Supabase Auth, magic link.
Restrict signup to @grinnell.edu addresses. Enforce server-side.
Pages: Landing (polished marketing-style starter page explaining the problem and the app), Sign Up, Log In, Profile.
Profile shows: name, photo, today's remaining quota, active session with live countdown, upcoming reservations, past sessions.

Server-Side Jobs (do not skip — the app rots without these)
Use Supabase pg_cron / Edge Functions. These must not depend on any browser being open:

Expire sessions 2 hours after check-in → flip room to GREEN.
Auto-deny join requests at the 2-minute mark.
Truncate walk-in sessions when they collide with an upcoming reservation or class.
Release YELLOW reservations after a 15-minute no-show grace period → flip to GREEN.

Realtime
Supabase Realtime subscriptions so room colors update live on every device. If someone claims a room, my map turns red without a refresh.
Data Model
Design the Postgres schema (users, rooms, class_schedule, reservations, sessions, join_requests, occupancy) with RLS policies enforcing:

Occupant identity readable only by other occupants of that same room.
Requester identity readable only by occupants of the room being requested.
Headcount readable by everyone.
Quota limits enforced at the DB layer.

Seed Data
Generate realistic placeholder data: 60 rooms, a plausible weekday class schedule with made-up course names, and a handful of fake active sessions and reservations so the map isn't all green on first load.
Deliverables

Working app, mobile-web first.
SETUP.md — plain-English walkthrough of creating the Supabase project, running migrations, and setting env vars. Assume I have never used a backend before.
SCHEMA.md — the data model and RLS policies explained in prose, not just SQL.
LIMITATIONS.md — floor plan is placeholder; class schedule is fabricated; occupancy is self-reported and unverifiable (no geofencing).

Build Order

Supabase schema + RLS + seed data
Auth + landing/login/signup
Isometric SVG map + floor switcher
Room detail sheet + check-in
Reservation calendar
Join request flow with 2-min timer
Cron jobs
Realtime
Profile page

Do not build features not listed here. Ask before adding anything.