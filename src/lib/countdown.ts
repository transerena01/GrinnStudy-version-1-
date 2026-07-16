import { differenceInMinutes, format, isSameDay } from 'date-fns'

// This app has no real building location, and the database computes derived
// timestamps (session/reservation/class boundaries) from naive `date + time`
// arithmetic evaluated under the DB session's timezone (UTC) — a value meaning
// "noon, building-local" round-trips through the API as an ISO string like
// "...T12:00:00+00:00": the DIGITS are the intended wall-clock time, but they carry
// a UTC label they don't really have. If a browser formats that using ITS OWN local
// timezone (the default behavior of `new Date(iso)` + standard formatting), the
// displayed clock time silently shifts by the viewer's UTC offset — a viewer at
// UTC+7 would see a real noon reservation rendered as 7:00 PM. Every consumer needs
// to agree: treat the UTC-labeled digits AS the building's wall clock, always,
// regardless of where the viewer's device thinks it is. buildingNow() and
// parseBuildingTimestamp() make that convention explicit instead of leaving it to
// incidental browser-timezone behavior.
//
// Note this only affects ABSOLUTE clock-time display and "what time/day is it at
// the building right now" comparisons. RELATIVE durations (e.g. minutesUntil, or
// anything diffing two real Date instants like join-request timers built from
// `now()`-sourced timestamps) are unaffected — a difference between two true instants
// is timezone-agnostic and was never wrong.

function parseBuildingTimestamp(iso: string): Date {
  const d = new Date(iso)
  return new Date(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
  )
}

// "What time/date is it at the building right now" — use this instead of `new
// Date()` anywhere that needs to compare against naive DB-sourced wall-clock values
// (today's date, current time-of-day, day of week).
export function buildingNow(): Date {
  const n = new Date()
  return new Date(
    n.getUTCFullYear(),
    n.getUTCMonth(),
    n.getUTCDate(),
    n.getUTCHours(),
    n.getUTCMinutes(),
    n.getUTCSeconds(),
  )
}

// "47 min" / "1h 12m" — used for both "free for X" and "frees up in X" countdowns.
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return 'less than a minute'
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

export function formatClockTime(iso: string): string {
  return format(parseBuildingTimestamp(iso), 'h:mm a')
}

// "07/13/2026 7:00 PM" — used wherever the date isn't otherwise obvious from context
// (e.g. a reservation start time, which may be tomorrow or later, not just today).
export function formatClockDateTime(iso: string): string {
  return format(parseBuildingTimestamp(iso), 'MM/dd/yyyy h:mm a')
}

// Relative duration between two real instants — timezone-agnostic, no building-time
// conversion needed (see note above).
export function minutesUntil(iso: string, now = new Date()): number {
  return differenceInMinutes(new Date(iso), now)
}

// Formats a Postgres "HH:MM:SS" time-of-day string (no date attached) as "8:00 AM".
// Pure string math — deliberately avoids Date/timezone machinery entirely, since
// there's no real calendar date attached to convert in the first place.
export function formatSqlTime(t: string): string {
  const [hStr, mStr] = t.split(':')
  let h = Number(hStr)
  const m = Number(mStr)
  const period = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${h}:${String(m).padStart(2, '0')} ${period}`
}

export function formatSqlTimeRange(start: string, end: string): string {
  return `${formatSqlTime(start)}–${formatSqlTime(end)}`
}

// Minutes-since-midnight of a DB timestamp, in building wall-clock terms — e.g. for
// comparing a session's expires_at against candidate reservation slot start times.
export function buildingTimeOfDayMinutes(iso: string): number {
  const d = parseBuildingTimestamp(iso)
  return d.getHours() * 60 + d.getMinutes()
}

// Formats a Postgres "YYYY-MM-DD" date string as "today" or "Tue, Jul 14".
export function formatSqlDateLabel(dateStr: string, now: Date = buildingNow()): string {
  const d = new Date(`${dateStr}T00:00:00`)
  if (isSameDay(d, now)) return 'today'
  return format(d, 'EEE, MMM d')
}
