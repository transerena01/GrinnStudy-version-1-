# GrinnStudy 📚

Find a study room in HSSC without doing three laps of the building first.

Community-built, student-made, **not** affiliated with Grinnell College.
Just a solo dev 

## tech stack 🛠️

- **Frontend:** React 18 + TypeScript + Vite
- **Routing:** React Router v6
- **Styling:** Tailwind CSS
- **Server state:** TanStack Query
- **Backend:** Supabase (Postgres, Auth, Realtime, RLS, Edge Functions, pg_cron)
- **Map:** hand-authored isometric 2.5D SVG — no Three.js, no WebGL, just vibes and coordinates
- **Dates:** date-fns
- **Deploy:** Vercel, mobile-web first (you're using this while walking around a building)

## auth 🔑

- Supabase magic link (no passwords).
- **@grinnell.edu emails only**

  ## how rooms work 🚦

Every room has is color coded:

- ⬛ **BLACK** — class in session. 
- 🟥 **RED** — someone's in there. They checked in and got 2 hours max.
- 🟨 **YELLOW** — reserved. Booked earlier in the day. Booked a few days ahead using the calendar! 
- 🟩 **GREEN** — free rn. 

---

## what you can actually do

**Claim a room (walk-in)** → tap a green room, check in, it flips red, 2-hour timer starts. Done.

**Reserve ahead** → calendar view, reserve with your party size, room goes yellow till you check in.

**Ask to join a red room** → request once, ever, per room. The people inside get 2 mins to approve or deny. No response = denied. 
If you're in, you get "Approved — head to Room 3315." If not, "No access" and that's the end of it

