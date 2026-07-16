import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

export function Landing() {
  const { session, authError } = useAuth()
  if (session) return <Navigate to="/home" replace />

  return (
    <div className="flex min-h-svh flex-col bg-cream">
      <header className="flex items-center justify-between px-5 py-4">
        <span className="text-lg font-semibold text-ink">HSSC Room Finder</span>
        <Link
          to="/login"
          className="text-sm font-medium text-ink hover:opacity-70"
        >
          Log in
        </Link>
      </header>

      {authError && (
        <div className="mx-5 mt-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {authError}{' '}
          <Link to="/login" className="font-medium underline">
            Try again
          </Link>
        </div>
      )}

      <main className="flex flex-1 flex-col justify-center gap-10 px-5 py-10">
        <div className="mx-auto max-w-md text-center">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Stop wandering the HSSC looking for an open room.
          </h1>
          <p className="mt-4 text-base text-ink/70">
            See every study room's status at a glance — free, occupied, reserved, or in
            class — and claim or book one in a couple taps, right from your phone.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              to="/signup"
              className="rounded-full bg-ink px-6 py-3 text-center font-medium text-white transition hover:bg-black"
            >
              Sign up with your Grinnell email
            </Link>
            <Link
              to="/login"
              className="rounded-full border border-ink/20 bg-white px-6 py-3 text-center font-medium text-ink transition hover:bg-brand-pink-soft"
            >
              Log in
            </Link>
          </div>
        </div>

        <div className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
          <FeatureCard
            color="bg-[#3f9142]"
            title="See it live"
            body="A color-coded map of every room, updated in real time as people check in and out."
          />
          <FeatureCard
            color="bg-[#c67d12]"
            title="Reserve ahead"
            body="Book an open slot in advance so you're not stuck hunting when your study group shows up."
          />
          <FeatureCard
            color="bg-brand-pink"
            title="Stay anonymous"
            body="Anyone can see how many people are in a room. Nobody can see who — unless you let them in."
          />
        </div>
      </main>

      <footer className="px-5 py-6 text-center text-xs text-ink/40">
        An independent, student-built tool for Grinnell College. Not affiliated with or
        endorsed by the college.
      </footer>
    </div>
  )
}

function FeatureCard({
  color,
  title,
  body,
}: {
  color: string
  title: string
  body: string
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className={`mb-3 h-2 w-8 rounded-full ${color}`} />
      <h2 className="font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-sm text-ink/70">{body}</p>
    </div>
  )
}
