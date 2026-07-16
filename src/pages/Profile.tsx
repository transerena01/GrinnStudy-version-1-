import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useMyProfile } from '../hooks/useMyProfile'
import { useMyQuotaToday } from '../hooks/useMyQuotaToday'
import { useMyActiveSession } from '../hooks/useMyActiveSession'
import { useMyUpcomingReservations } from '../hooks/useMyReservations'
import { useMyPastSessions } from '../hooks/useMyPastSessions'
import { useClockTick } from '../hooks/useClockTick'
import {
  formatClockTime,
  formatDuration,
  formatSqlDateLabel,
  formatSqlTimeRange,
  minutesUntil,
} from '../lib/countdown'

export function Profile() {
  useClockTick()

  const profile = useMyProfile()
  const quota = useMyQuotaToday()
  const activeSession = useMyActiveSession()
  const upcoming = useMyUpcomingReservations()
  const past = useMyPastSessions()

  return (
    <div className="min-h-svh bg-cream pb-10">
      <header className="flex items-center justify-between px-4 py-3">
        <Link to="/home" className="text-sm font-medium text-ink hover:opacity-70">
          ← Back to map
        </Link>
        <button
          onClick={() => supabase.auth.signOut()}
          className="rounded-full border border-ink/20 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-brand-pink-soft"
        >
          Log out
        </button>
      </header>

      <main className="mx-auto max-w-md px-5 py-6">
        <div className="flex items-center gap-4">
          {profile.data?.photo_url ? (
            <img
              src={profile.data.photo_url}
              alt=""
              className="h-16 w-16 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-pink-soft text-xl font-semibold text-ink">
              {profile.data?.full_name?.[0]?.toUpperCase() ?? '?'}
            </div>
          )}
          <div>
            <h1 className="text-lg font-bold text-ink">{profile.data?.full_name ?? '—'}</h1>
            <p className="text-sm text-ink/50">{profile.data?.email}</p>
          </div>
        </div>

        <Section title="Today's quota">
          {quota.data ? (
            <div className="space-y-1 rounded-2xl bg-white p-4 text-sm text-ink/70 shadow-sm">
              <p>
                {quota.data.sessions_used} of 2 sessions used ·{' '}
                {quota.data.sessions_remaining} remaining
              </p>
              <p>
                {formatDuration(Math.round(quota.data.minutes_used))} of 4h used ·{' '}
                {formatDuration(Math.round(quota.data.minutes_remaining))} remaining
              </p>
            </div>
          ) : (
            <Placeholder loading={quota.isLoading} />
          )}
        </Section>

        <Section title="Active session">
          {activeSession.data ? (
            <div className="rounded-2xl bg-[#c1502e]/10 p-4 shadow-sm">
              <p className="text-sm font-medium text-ink">Room {activeSession.data.room_id}</p>
              <p className="text-sm text-ink/70">
                {activeSession.data.headcount} {activeSession.data.headcount === 1 ? 'person' : 'people'} ·
                frees up in {formatDuration(minutesUntil(activeSession.data.expires_at))} (at{' '}
                {formatClockTime(activeSession.data.expires_at)})
              </p>
            </div>
          ) : activeSession.isLoading ? (
            <Placeholder loading />
          ) : (
            <p className="text-sm text-ink/50">No active session right now.</p>
          )}
        </Section>

        <Section title="Upcoming reservations">
          {upcoming.data && upcoming.data.length > 0 ? (
            <ul className="space-y-2">
              {upcoming.data.map((r) => (
                <li key={r.id} className="rounded-2xl bg-[#c67d12]/10 p-4 text-sm shadow-sm">
                  <p className="font-medium text-ink">Room {r.room_id}</p>
                  <p className="text-ink/70">
                    {formatSqlDateLabel(r.reservation_date)}, {formatSqlTimeRange(r.start_time, r.end_time)} ·
                    party of {r.party_size}
                  </p>
                </li>
              ))}
            </ul>
          ) : upcoming.isLoading ? (
            <Placeholder loading />
          ) : (
            <p className="text-sm text-ink/50">No upcoming reservations.</p>
          )}
        </Section>

        <Section title="Past sessions">
          {past.data && past.data.length > 0 ? (
            <ul className="space-y-2">
              {past.data.map((s) => (
                <li key={s.id} className="rounded-2xl bg-white p-4 text-sm shadow-sm">
                  <p className="font-medium text-ink">Room {s.room_id}</p>
                  <p className="text-ink/70">
                    {formatSqlDateLabel(s.checked_in_at.slice(0, 10))}, checked in at{' '}
                    {formatClockTime(s.checked_in_at)}
                    {s.ended_at ? ` – ${formatClockTime(s.ended_at)}` : ''} · {s.headcount}{' '}
                    {s.headcount === 1 ? 'person' : 'people'}
                  </p>
                </li>
              ))}
            </ul>
          ) : past.isLoading ? (
            <Placeholder loading />
          ) : (
            <p className="text-sm text-ink/50">No past sessions yet.</p>
          )}
        </Section>
      </main>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  )
}

function Placeholder({ loading }: { loading: boolean }) {
  return <p className="text-sm text-ink/40">{loading ? 'Loading…' : '—'}</p>
}
